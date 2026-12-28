import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import {
  ApprovalStepDefinition,
  ProcedureField,
  ProcedureVisibility,
  computeSlaDueAt,
  resolveStepApproversWithDelegations,
  validateFormDataAgainstFields,
} from "./config/workflowResolver";
import { evaluateStepCondition } from "./config/workflowConditionEngine";
import { dispatchWebhookEventInternal } from "./webhookEngine";

interface SkippedHistoryEntry {
  stepIndex: number;
  stepNameAr: string;
  stepNameEn: string;
  actorId: string;
  actorNameAr: string;
  actorNameEn: string;
  action: "AUTO_SKIPPED";
  comment: string;
  timestamp: string;
}

function findNextMatchingStep(
  steps: ApprovalStepDefinition[],
  startIndex: number,
  formData: Record<string, unknown>,
  nowIso: string,
): { matchedIndex: number | null; skippedEntries: SkippedHistoryEntry[] } {
  const skippedEntries: SkippedHistoryEntry[] = [];
  for (let i = startIndex; i < steps.length; i++) {
    const step = steps[i];
    if (evaluateStepCondition(step.condition, formData)) {
      return { matchedIndex: i, skippedEntries };
    }
    skippedEntries.push({
      stepIndex: i,
      stepNameAr: step.nameAr || `المرحلة ${i + 1}`,
      stepNameEn: step.nameEn || `Step ${i + 1}`,
      actorId: "SYSTEM",
      actorNameAr: "محرك القواعد التلقائي",
      actorNameEn: "Rule Engine",
      action: "AUTO_SKIPPED",
      comment: "تم تخطي المرحلة لعدم تحقق الشرط | Condition not met",
      timestamp: nowIso,
    });
  }
  return { matchedIndex: null, skippedEntries };
}

type WorkflowAction = "APPROVE" | "REJECT" | "RETURN" | "REASSIGN";

interface WorkflowAttachment {
  id: string;
  name: string;
  url: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

function sanitizeAttachments(raw: unknown): WorkflowAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkflowAttachment[] = [];
  for (const item of raw.slice(0, 10)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const a = item as Record<string, unknown>;
    const url = typeof a.url === "string" ? a.url.trim() : "";
    if (!url.startsWith("https://") && !url.startsWith("http://")) continue;
    out.push({
      id:
        typeof a.id === "string" && a.id.trim()
          ? a.id.trim().slice(0, 64)
          : `att_${out.length + 1}`,
      name:
        typeof a.name === "string" && a.name.trim()
          ? a.name.trim().slice(0, 180)
          : "attachment",
      url: url.slice(0, 2048),
      contentType:
        typeof a.contentType === "string" && a.contentType.trim()
          ? a.contentType.trim().slice(0, 120)
          : "application/octet-stream",
      sizeBytes:
        typeof a.sizeBytes === "number" && Number.isFinite(a.sizeBytes)
          ? Math.max(0, Math.round(a.sizeBytes))
          : 0,
      uploadedAt:
        typeof a.uploadedAt === "string" && a.uploadedAt.trim()
          ? a.uploadedAt.trim().slice(0, 64)
          : new Date().toISOString(),
    });
  }
  return out;
}

function sanitizeSignatureDataUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("data:image/png;base64,")) return null;
  if (trimmed.length > 65536) {
    throw new HttpsError(
      "invalid-argument",
      "التوقيع الإلكتروني يتجاوز الحجم المسموح. | Signature image is too large (max 64 KB).",
    );
  }
  return trimmed;
}

function isUserAllowedForProcedure(
  visibility: ProcedureVisibility | undefined,
  userData: Record<string, unknown>,
  isAdmin: boolean,
): boolean {
  if (isAdmin || !visibility) return true;
  const depts = visibility.departmentIds || [];
  const branches = visibility.branchIds || [];
  const roles = visibility.roleIds || [];

  if (
    depts.length > 0 &&
    (typeof userData.departmentId !== "string" ||
      !depts.includes(userData.departmentId))
  ) {
    return false;
  }
  if (
    branches.length > 0 &&
    (typeof userData.branchId !== "string" ||
      !branches.includes(userData.branchId))
  ) {
    return false;
  }
  if (roles.length > 0) {
    const userRoles = Array.isArray(userData.customRoleIds)
      ? userData.customRoleIds
      : [];
    const hasMatch = roles.some(
      (r) => userRoles.includes(r) || userData.role === r,
    );
    if (!hasMatch) return false;
  }
  return true;
}

async function notifyUsersSafe(
  userIds: string[],
  titleAr: string,
  titleEn: string,
  bodyAr: string,
  bodyEn: string,
  data: Record<string, string>,
) {
  await Promise.allSettled(
    userIds.map((uid) =>
      sendNotificationInternal(uid, titleAr, titleEn, bodyAr, bodyEn, data),
    ),
  );
}

/**
 * submitWorkflowInstance — submits a new self-service internal procedure instance
 * and routes it to Step 1 approvers (or auto-approves if 0 approval steps are configured).
 */
export const submitWorkflowInstance = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }

  const { procedureId, formData, comment, attachments } = data || {};
  if (typeof procedureId !== "string" || !procedureId.trim()) {
    throw new HttpsError("invalid-argument", "procedureId is required.");
  }

  const uid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;

  const [procDoc, userDoc] = await Promise.all([
    db.collection("procedures").doc(procedureId.trim()).get(),
    db.collection("users").doc(uid).get(),
  ]);

  if (!procDoc.exists) {
    throw new HttpsError("not-found", "Procedure not found.");
  }
  const proc = procDoc.data()!;
  if (proc.status !== "Published") {
    throw new HttpsError(
      "failed-precondition",
      "هذا الإجراء غير منشور حالياً. | This procedure is not published.",
    );
  }

  const userData: Record<string, unknown> = userDoc.exists
    ? (userDoc.data() as Record<string, unknown>)
    : {
        userId: uid,
        role: context.auth.token.role,
        branchId: context.auth.token.branchId || null,
        departmentId: context.auth.token.departmentId || null,
        userNameAr: context.auth.token.userNameAr || uid,
        userNameEn: context.auth.token.userNameEn || uid,
      };

  if (!isUserAllowedForProcedure(proc.visibility, userData, isAdmin)) {
    throw new HttpsError(
      "permission-denied",
      "غير مصرح لك بتقديم هذا الإجراء. | You are not authorized to submit this procedure.",
    );
  }

  const fields: ProcedureField[] = Array.isArray(proc.fields)
    ? proc.fields
    : [];
  const approvalSteps: ApprovalStepDefinition[] = Array.isArray(
    proc.approvalSteps,
  )
    ? proc.approvalSteps
    : [];

  const validFormData = validateFormDataAgainstFields(formData, fields);
  const nowIso = new Date().toISOString();

  let status: "PendingApproval" | "Approved" = "Approved";
  let currentStepIndex = 0;
  let currentApproverIds: string[] = [];
  let delegatedFromMap: Record<string, string> = {};
  let slaDueAt: string | null = null;

  const { matchedIndex, skippedEntries } = findNextMatchingStep(
    approvalSteps,
    0,
    validFormData,
    nowIso,
  );

  if (matchedIndex !== null) {
    const targetStep = approvalSteps[matchedIndex];
    const resolved = await resolveStepApproversWithDelegations(
      targetStep,
      userData,
      proc.departmentId || null,
      proc.procedureId || procDoc.id,
    );
    currentApproverIds = resolved.approverIds;
    delegatedFromMap = resolved.delegatedFromMap;
    if (currentApproverIds.length === 0) {
      throw new HttpsError(
        "failed-precondition",
        `تعذر تحديد المعتمد للمرحلة (${targetStep.nameAr}). يرجى ضبط التسلسل الإداري أو مدير القسم أولاً. | Could not resolve an approver for step ${matchedIndex + 1} (${targetStep.nameEn}). Please configure manager/department head first.`,
      );
    }
    currentStepIndex = matchedIndex;
    status = "PendingApproval";
    slaDueAt = computeSlaDueAt(targetStep.slaHours);
  } else if (approvalSteps.length > 0) {
    currentStepIndex = approvalSteps.length;
  }

  const instanceId = `WF-${uuidv4().substring(0, 10).toUpperCase()}`;
  const referenceNo = `${proc.code || "PROC"}-${new Date().getFullYear()}-${instanceId.slice(-6)}`;
  const requesterNameAr = String(
    userData.userNameAr || userData.username || uid,
  );
  const requesterNameEn = String(userData.userNameEn || requesterNameAr);

  const participantIds = Array.from(
    new Set([uid, ...currentApproverIds, ...Object.values(delegatedFromMap)]),
  );
  const initialHistory = [
    {
      stepIndex: -1,
      stepNameAr: "تقديم الطلب",
      stepNameEn: "Submitted",
      actorId: uid,
      actorNameAr: requesterNameAr,
      actorNameEn: requesterNameEn,
      action: "SUBMITTED",
      comment: typeof comment === "string" ? comment.trim().slice(0, 1000) : "",
      timestamp: nowIso,
    },
    ...skippedEntries,
  ];

  await db
    .collection("workflowInstances")
    .doc(instanceId)
    .set({
      instanceId,
      referenceNo,
      procedureId: proc.procedureId || procDoc.id,
      procedureCode: proc.code || procDoc.id,
      procedureTitleAr: proc.titleAr || "",
      procedureTitleEn: proc.titleEn || proc.titleAr || "",
      procedureVersion: proc.schemaVersion || 1,
      departmentId: proc.departmentId || userData.departmentId || null,
      branchId: userData.branchId || null,
      requesterId: uid,
      requesterNameAr,
      requesterNameEn,
      requesterDepartmentId: userData.departmentId || null,
      status,
      formData: validFormData,
      attachments: sanitizeAttachments(attachments),
      fieldsSnapshot: fields,
      approvalStepsSnapshot: approvalSteps,
      currentStepIndex,
      currentApproverIds,
      delegatedFromMap,
      participantIds,
      slaDueAt,
      approvalHistory: initialHistory,
      createdAt: nowIso,
      submittedAt: nowIso,
      completedAt: status === "Approved" ? nowIso : null,
      updatedAt: FieldValue.serverTimestamp(),
    });

  if (currentApproverIds.length > 0) {
    await notifyUsersSafe(
      currentApproverIds,
      `طلب اعتماد جديد: ${proc.titleAr}`,
      `New Approval Request: ${proc.titleEn || proc.titleAr}`,
      `قدم ${requesterNameAr} طلباً برقم ${referenceNo} بانتظار اعتمادك.`,
      `${requesterNameEn} submitted ${referenceNo} awaiting your approval.`,
      { instanceId, referenceNo, type: "WORKFLOW_APPROVAL_REQUIRED" },
    );
  }

  await Promise.allSettled([
    logAuditSafe({
      userId: uid,
      userRole: context.auth.token.role || "REP",
      action: "WORKFLOW_SUBMITTED",
      entityType: "WORKFLOW",
      entityId: instanceId,
      details: { procedureId: procDoc.id, referenceNo, status },
    }),
    dispatchWebhookEventInternal("workflow.submitted", {
      instanceId,
      referenceNo,
      procedureId: procDoc.id,
      procedureTitleAr: proc.titleAr || "",
      procedureTitleEn: proc.titleEn || proc.titleAr || "",
      requesterId: uid,
      requesterNameAr,
      requesterNameEn,
      status,
    }),
  ]);

  return { success: true, instanceId, referenceNo, status };
});

/**
 * actOnWorkflowInstance — atomic Approve / Reject / Return-for-Edit / Reassign action.
 */
export const actOnWorkflowInstance = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { instanceId, action, comment, targetApproverId, signatureDataUrl } =
    data || {};
  if (typeof instanceId !== "string" || !instanceId.trim()) {
    throw new HttpsError("invalid-argument", "instanceId is required.");
  }
  const validActions: WorkflowAction[] = [
    "APPROVE",
    "REJECT",
    "RETURN",
    "REASSIGN",
  ];
  if (
    typeof action !== "string" ||
    !validActions.includes(action as WorkflowAction)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "action must be APPROVE, REJECT, RETURN, or REASSIGN.",
    );
  }
  const typedAction = action as WorkflowAction;

  const actorId = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
  const cleanComment =
    typeof comment === "string" ? comment.trim().slice(0, 1000) : "";
  const cleanSignature =
    action === "APPROVE" ? sanitizeSignatureDataUrl(signatureDataUrl) : null;

  const actorDoc = await db.collection("users").doc(actorId).get();
  const actorData = actorDoc.exists ? actorDoc.data()! : {};
  const actorNameAr = String(
    actorData.userNameAr || context.auth.token.userNameAr || actorId,
  );
  const actorNameEn = String(
    actorData.userNameEn || context.auth.token.userNameEn || actorNameAr,
  );

  let reassignTargetName = "";
  if (action === "REASSIGN") {
    if (typeof targetApproverId !== "string" || !targetApproverId.trim()) {
      throw new HttpsError(
        "invalid-argument",
        "targetApproverId is required for REASSIGN.",
      );
    }
    const targetDoc = await db
      .collection("users")
      .doc(targetApproverId.trim())
      .get();
    if (!targetDoc.exists || targetDoc.data()?.isActive === false) {
      throw new HttpsError(
        "not-found",
        "Target approver not found or inactive.",
      );
    }
    const targetData = targetDoc.data();
    reassignTargetName = String(
      targetData?.userNameAr ||
        targetData?.userNameEn ||
        targetApproverId.trim(),
    );
  }

  const instanceRef = db.collection("workflowInstances").doc(instanceId.trim());
  const preDoc = await instanceRef.get();
  if (!preDoc.exists) {
    throw new HttpsError("not-found", "Workflow instance not found.");
  }
  const preData = preDoc.data()!;
  const steps: ApprovalStepDefinition[] = Array.isArray(
    preData.approvalStepsSnapshot,
  )
    ? preData.approvalStepsSnapshot
    : [];
  const curIdx =
    typeof preData.currentStepIndex === "number" ? preData.currentStepIndex : 0;

  const nowIso = new Date().toISOString();

  // Pre-resolve next matching conditional step & approvers (with OOO delegations) outside transaction
  let preResolvedNextStepIdx: number | null = null;
  let preResolvedNextApprovers: string[] = [];
  let preResolvedNextDelegationMap: Record<string, string> = {};
  let preSkippedEntries: SkippedHistoryEntry[] = [];

  if (action === "APPROVE" && curIdx + 1 < steps.length) {
    const preFormData =
      preData.formData && typeof preData.formData === "object"
        ? (preData.formData as Record<string, unknown>)
        : {};
    const { matchedIndex, skippedEntries } = findNextMatchingStep(
      steps,
      curIdx + 1,
      preFormData,
      nowIso,
    );
    preSkippedEntries = skippedEntries;
    preResolvedNextStepIdx = matchedIndex;

    if (matchedIndex !== null) {
      const reqUserDoc = await db
        .collection("users")
        .doc(preData.requesterId)
        .get();
      const reqUserData = reqUserDoc.exists
        ? (reqUserDoc.data() as Record<string, unknown>)
        : {
            branchId: preData.branchId,
            departmentId: preData.requesterDepartmentId,
          };
      const resolved = await resolveStepApproversWithDelegations(
        steps[matchedIndex],
        reqUserData,
        preData.departmentId || null,
        preData.procedureId || null,
      );
      preResolvedNextApprovers = resolved.approverIds;
      preResolvedNextDelegationMap = resolved.delegatedFromMap;
      if (preResolvedNextApprovers.length === 0) {
        throw new HttpsError(
          "failed-precondition",
          `تعذر تحديد المعتمد للمرحلة التالية (${steps[matchedIndex].nameAr}). | Could not resolve approver for next step (${steps[matchedIndex].nameEn}).`,
        );
      }
    }
  }

  const txResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(instanceRef);
    if (!snap.exists) {
      throw new HttpsError("not-found", "Workflow instance not found.");
    }
    const inst = snap.data()!;
    if (inst.status !== "PendingApproval") {
      throw new HttpsError(
        "failed-precondition",
        "هذا الطلب ليس في حالة انتظار الاعتماد. | Workflow is not pending approval.",
      );
    }

    const currentApprovers: string[] = Array.isArray(inst.currentApproverIds)
      ? inst.currentApproverIds
      : [];
    if (!isAdmin && !currentApprovers.includes(actorId)) {
      throw new HttpsError(
        "permission-denied",
        "لست مخولاً لاتخاذ إجراء على هذه المرحلة. | You are not an assigned approver for this step.",
      );
    }

    const txSteps: ApprovalStepDefinition[] = Array.isArray(
      inst.approvalStepsSnapshot,
    )
      ? inst.approvalStepsSnapshot
      : [];
    const stepIdx =
      typeof inst.currentStepIndex === "number" ? inst.currentStepIndex : 0;
    const step = txSteps[stepIdx];

    if (action === "REJECT" && step?.requireCommentOnReject && !cleanComment) {
      throw new HttpsError(
        "invalid-argument",
        "يجب كتابة سبب الرفض. | A comment is required when rejecting.",
      );
    }
    if (action === "RETURN" && step && !step.allowReturnForEdit) {
      throw new HttpsError(
        "failed-precondition",
        "لا يسمح بإرجاع الطلب للتعديل في هذه المرحلة. | Return for edit is disabled on this step.",
      );
    }

    const history = Array.isArray(inst.approvalHistory)
      ? [...inst.approvalHistory]
      : [];
    const participants = new Set<string>(
      Array.isArray(inst.participantIds) ? inst.participantIds : [],
    );
    participants.add(actorId);

    const actionMap: Record<WorkflowAction, string> = {
      APPROVE: "APPROVED",
      REJECT: "REJECTED",
      RETURN: "RETURNED",
      REASSIGN: "REASSIGNED",
    };

    const existingDelegationMap: Record<string, string> =
      inst.delegatedFromMap && typeof inst.delegatedFromMap === "object"
        ? (inst.delegatedFromMap as Record<string, string>)
        : {};
    const delegatedFromUserId = existingDelegationMap[actorId] || null;

    history.push({
      stepIndex: stepIdx,
      stepNameAr: step?.nameAr || `المرحلة ${stepIdx + 1}`,
      stepNameEn: step?.nameEn || `Step ${stepIdx + 1}`,
      actorId,
      actorNameAr,
      actorNameEn,
      action: actionMap[typedAction],
      comment:
        action === "REASSIGN"
          ? `${cleanComment ? cleanComment + " — " : ""}→ ${reassignTargetName}`
          : cleanComment,
      ...(cleanSignature ? { signatureDataUrl: cleanSignature } : {}),
      ...(delegatedFromUserId ? { delegatedFromUserId } : {}),
      timestamp: nowIso,
    });

    let nextStatus = inst.status;
    let nextStepIndex = stepIdx;
    let nextApprovers: string[] = currentApprovers;
    let nextDelegatedFromMap: Record<string, string> = existingDelegationMap;
    let nextSlaDueAt: string | null = inst.slaDueAt || null;
    let completedAt: string | null = null;
    let notifyTargets: string[] = [];

    if (action === "APPROVE") {
      if (preSkippedEntries.length > 0) {
        history.push(...preSkippedEntries);
      }
      if (preResolvedNextStepIdx !== null) {
        nextStepIndex = preResolvedNextStepIdx;
        nextApprovers = preResolvedNextApprovers;
        nextDelegatedFromMap = preResolvedNextDelegationMap;
        nextApprovers.forEach((id) => participants.add(id));
        Object.values(nextDelegatedFromMap).forEach((id) =>
          participants.add(id),
        );
        nextSlaDueAt = computeSlaDueAt(txSteps[nextStepIndex].slaHours);
        nextStatus = "PendingApproval";
        notifyTargets = nextApprovers;
      } else {
        nextStatus = "Approved";
        nextApprovers = [];
        nextDelegatedFromMap = {};
        nextSlaDueAt = null;
        completedAt = nowIso;
        notifyTargets = [inst.requesterId];
      }
    } else if (action === "REJECT") {
      nextStatus = "Rejected";
      nextApprovers = [];
      nextDelegatedFromMap = {};
      nextSlaDueAt = null;
      completedAt = nowIso;
      notifyTargets = [inst.requesterId];
    } else if (action === "RETURN") {
      nextStatus = "ReturnedForEdit";
      nextApprovers = [];
      nextDelegatedFromMap = {};
      nextSlaDueAt = null;
      notifyTargets = [inst.requesterId];
    } else if (action === "REASSIGN") {
      const targetId = String(targetApproverId).trim();
      nextApprovers = [targetId];
      nextDelegatedFromMap = {};
      participants.add(targetId);
      notifyTargets = [targetId];
    }

    tx.update(instanceRef, {
      status: nextStatus,
      currentStepIndex: nextStepIndex,
      currentApproverIds: nextApprovers,
      delegatedFromMap: nextDelegatedFromMap,
      participantIds: Array.from(participants),
      slaDueAt: nextSlaDueAt,
      approvalHistory: history,
      completedAt,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      status: nextStatus,
      referenceNo: inst.referenceNo,
      titleAr: inst.procedureTitleAr,
      titleEn: inst.procedureTitleEn,
      notifyTargets,
    };
  });

  if (txResult.notifyTargets.length > 0) {
    const statusLabelAr: Record<string, string> = {
      Approved: "تمت الموافقة النهائية على طلبك",
      Rejected: "تم رفض طلبك",
      ReturnedForEdit: "تم إرجاع طلبك للتعديل",
      PendingApproval: "طلب بانتظار اعتمادك",
    };
    const statusLabelEn: Record<string, string> = {
      Approved: "Your request was approved",
      Rejected: "Your request was rejected",
      ReturnedForEdit: "Your request was returned for edit",
      PendingApproval: "Request awaiting your approval",
    };
    await notifyUsersSafe(
      txResult.notifyTargets,
      `${statusLabelAr[txResult.status] || "تحديث طلب"}: ${txResult.titleAr}`,
      `${statusLabelEn[txResult.status] || "Workflow Update"}: ${txResult.titleEn}`,
      `المرجع ${txResult.referenceNo}${cleanComment ? ` — ${cleanComment}` : ""}`,
      `Ref ${txResult.referenceNo}${cleanComment ? ` — ${cleanComment}` : ""}`,
      {
        instanceId: instanceId.trim(),
        referenceNo: txResult.referenceNo,
        status: txResult.status,
      },
    );
  }

  const webhookPromises: Promise<unknown>[] = [];
  if (txResult.status === "Approved") {
    webhookPromises.push(
      dispatchWebhookEventInternal("workflow.approved", {
        instanceId: instanceId.trim(),
        referenceNo: txResult.referenceNo,
        titleAr: txResult.titleAr,
        titleEn: txResult.titleEn,
        actorId,
        comment: cleanComment,
      }),
    );
  } else if (txResult.status === "Rejected") {
    webhookPromises.push(
      dispatchWebhookEventInternal("workflow.rejected", {
        instanceId: instanceId.trim(),
        referenceNo: txResult.referenceNo,
        titleAr: txResult.titleAr,
        titleEn: txResult.titleEn,
        actorId,
        comment: cleanComment,
      }),
    );
  }

  await Promise.allSettled([
    logAuditSafe({
      userId: actorId,
      userRole: context.auth.token.role || "SUPERVISOR",
      action: `WORKFLOW_${action}`,
      entityType: "WORKFLOW",
      entityId: instanceId.trim(),
      details: {
        nextStatus: txResult.status,
        referenceNo: txResult.referenceNo,
      },
    }),
    ...webhookPromises,
  ]);

  return { success: true, status: txResult.status };
});

/**
 * resubmitWorkflowInstance — allows the requester to update formData and resubmit after ReturnedForEdit.
 */
export const resubmitWorkflowInstance = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { instanceId, formData, comment, attachments } = data || {};
  if (typeof instanceId !== "string" || !instanceId.trim()) {
    throw new HttpsError("invalid-argument", "instanceId is required.");
  }

  const uid = context.auth.uid;
  const instanceRef = db.collection("workflowInstances").doc(instanceId.trim());
  const preDoc = await instanceRef.get();
  if (!preDoc.exists) {
    throw new HttpsError("not-found", "Workflow instance not found.");
  }
  const preInst = preDoc.data()!;
  if (preInst.requesterId !== uid) {
    throw new HttpsError(
      "permission-denied",
      "فقط مقدم الطلب يمكنه إعادة الإرسال. | Only the requester can resubmit.",
    );
  }
  if (preInst.status !== "ReturnedForEdit") {
    throw new HttpsError(
      "failed-precondition",
      "الطلب ليس في حالة إرجاع للتعديل. | Request is not returned for edit.",
    );
  }

  const fields: ProcedureField[] = Array.isArray(preInst.fieldsSnapshot)
    ? preInst.fieldsSnapshot
    : [];
  const validFormData = validateFormDataAgainstFields(formData, fields);
  const steps: ApprovalStepDefinition[] = Array.isArray(
    preInst.approvalStepsSnapshot,
  )
    ? preInst.approvalStepsSnapshot
    : [];
  const stepIdx =
    typeof preInst.currentStepIndex === "number" ? preInst.currentStepIndex : 0;
  const nowIso = new Date().toISOString();

  const { matchedIndex, skippedEntries } = findNextMatchingStep(
    steps,
    stepIdx,
    validFormData,
    nowIso,
  );
  const targetStep = matchedIndex !== null ? steps[matchedIndex] : undefined;

  const reqUserDoc = await db.collection("users").doc(uid).get();
  const reqUserData = reqUserDoc.exists
    ? (reqUserDoc.data() as Record<string, unknown>)
    : {
        branchId: preInst.branchId,
        departmentId: preInst.requesterDepartmentId,
      };

  const resolvedResubmit = targetStep
    ? await resolveStepApproversWithDelegations(
        targetStep,
        reqUserData,
        preInst.departmentId || null,
        preInst.procedureId || null,
      )
    : { approverIds: [], delegatedFromMap: {} };
  const approvers = resolvedResubmit.approverIds;
  const delegatedFromMap = resolvedResubmit.delegatedFromMap;

  if (targetStep && approvers.length === 0) {
    throw new HttpsError(
      "failed-precondition",
      "تعذر تحديد المعتمد لإعادة التوجيه. | Could not resolve approver on resubmission.",
    );
  }

  const nextStatus: "PendingApproval" | "Approved" = targetStep
    ? "PendingApproval"
    : "Approved";

  const inst = await db.runTransaction(async (tx) => {
    const snap = await tx.get(instanceRef);
    if (!snap.exists) {
      throw new HttpsError("not-found", "Workflow instance not found.");
    }
    const current = snap.data()!;
    if (current.requesterId !== uid) {
      throw new HttpsError(
        "permission-denied",
        "فقط مقدم الطلب يمكنه إعادة الإرسال. | Only the requester can resubmit.",
      );
    }
    if (current.status !== "ReturnedForEdit") {
      throw new HttpsError(
        "failed-precondition",
        "الطلب ليس في حالة إرجاع للتعديل. | Request is not returned for edit.",
      );
    }

    const history = Array.isArray(current.approvalHistory)
      ? [...current.approvalHistory]
      : [];
    history.push({
      stepIndex: stepIdx,
      stepNameAr: "إعادة إرسال بعد التعديل",
      stepNameEn: "Resubmitted",
      actorId: uid,
      actorNameAr: current.requesterNameAr || uid,
      actorNameEn: current.requesterNameEn || uid,
      action: "RESUBMITTED",
      comment: typeof comment === "string" ? comment.trim().slice(0, 1000) : "",
      timestamp: nowIso,
    });
    if (skippedEntries.length > 0) {
      history.push(...skippedEntries);
    }

    const participants = Array.from(
      new Set([
        ...(current.participantIds || []),
        ...approvers,
        ...Object.values(delegatedFromMap),
      ]),
    );

    tx.update(instanceRef, {
      formData: validFormData,
      ...(attachments !== undefined
        ? { attachments: sanitizeAttachments(attachments) }
        : {}),
      status: nextStatus,
      currentStepIndex: matchedIndex !== null ? matchedIndex : steps.length,
      currentApproverIds: approvers,
      delegatedFromMap,
      participantIds: participants,
      slaDueAt: computeSlaDueAt(targetStep?.slaHours ?? null),
      completedAt: nextStatus === "Approved" ? nowIso : null,
      approvalHistory: history,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return current;
  });

  if (approvers.length > 0) {
    await notifyUsersSafe(
      approvers,
      `إعادة إرسال طلب للاعتماد: ${inst.procedureTitleAr}`,
      `Resubmitted Approval Request: ${inst.procedureTitleEn}`,
      `قام ${inst.requesterNameAr} بتعديل وإعادة إرسال ${inst.referenceNo}.`,
      `${inst.requesterNameEn} updated and resubmitted ${inst.referenceNo}.`,
      { instanceId: instanceRef.id, referenceNo: inst.referenceNo },
    );
  }

  await logAuditSafe({
    userId: uid,
    userRole: context.auth.token.role || "REP",
    action: "WORKFLOW_RESUBMITTED",
    entityType: "WORKFLOW",
    entityId: instanceRef.id,
  });

  return { success: true, status: nextStatus };
});

/**
 * cancelWorkflowInstance — requester or admin cancels an open workflow instance.
 */
export const cancelWorkflowInstance = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { instanceId, reason } = data || {};
  if (typeof instanceId !== "string" || !instanceId.trim()) {
    throw new HttpsError("invalid-argument", "instanceId is required.");
  }

  const uid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
  const instanceRef = db.collection("workflowInstances").doc(instanceId.trim());
  const actorDoc = await db.collection("users").doc(uid).get();
  const actorData = actorDoc.exists ? actorDoc.data()! : {};
  const actorNameAr = String(
    actorData.userNameAr || context.auth.token.userNameAr || uid,
  );
  const actorNameEn = String(
    actorData.userNameEn || context.auth.token.userNameEn || actorNameAr,
  );

  const nowIso = new Date().toISOString();
  await db.runTransaction(async (tx) => {
    const docSnap = await tx.get(instanceRef);
    if (!docSnap.exists) {
      throw new HttpsError("not-found", "Workflow instance not found.");
    }
    const inst = docSnap.data()!;
    if (!isAdmin && inst.requesterId !== uid) {
      throw new HttpsError(
        "permission-denied",
        "فقط مقدم الطلب أو المسؤول يمكنه إلغاء الطلب. | Only the requester or admin can cancel.",
      );
    }
    if (
      inst.status === "Approved" ||
      inst.status === "Rejected" ||
      inst.status === "Cancelled"
    ) {
      throw new HttpsError(
        "failed-precondition",
        "لا يمكن إلغاء طلب منتهٍ. | Cannot cancel a completed workflow.",
      );
    }

    const history = Array.isArray(inst.approvalHistory)
      ? [...inst.approvalHistory]
      : [];
    history.push({
      stepIndex:
        typeof inst.currentStepIndex === "number" ? inst.currentStepIndex : 0,
      stepNameAr: "إلغاء الطلب",
      stepNameEn: "Cancelled",
      actorId: uid,
      actorNameAr,
      actorNameEn,
      action: "CANCELLED",
      comment: typeof reason === "string" ? reason.trim().slice(0, 500) : "",
      timestamp: nowIso,
    });

    tx.update(instanceRef, {
      status: "Cancelled",
      currentApproverIds: [],
      slaDueAt: null,
      completedAt: nowIso,
      approvalHistory: history,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  await logAuditSafe({
    userId: uid,
    userRole: context.auth.token.role || "REP",
    action: "WORKFLOW_CANCELLED",
    entityType: "WORKFLOW",
    entityId: instanceRef.id,
  });

  return { success: true, status: "Cancelled" };
});

/**
 * addWorkflowComment — inline discussion comment on a workflow instance
 * visible to requester, approvers, and admins, with automatic participant notifications.
 */
export const addWorkflowComment = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { instanceId, text } = data || {};
  if (typeof instanceId !== "string" || !instanceId.trim()) {
    throw new HttpsError("invalid-argument", "instanceId is required.");
  }
  if (typeof text !== "string" || !text.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "نص التعليق مطلوب. | Comment text is required.",
    );
  }

  const cleanText = text.trim().slice(0, 1000);
  const uid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;

  const [actorDoc, instanceSnap] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("workflowInstances").doc(instanceId.trim()).get(),
  ]);

  if (!instanceSnap.exists) {
    throw new HttpsError("not-found", "Workflow instance not found.");
  }

  const inst = instanceSnap.data()!;
  const participants: string[] = Array.isArray(inst.participantIds)
    ? inst.participantIds
    : [];
  const approvers: string[] = Array.isArray(inst.currentApproverIds)
    ? inst.currentApproverIds
    : [];

  if (
    !isAdmin &&
    inst.requesterId !== uid &&
    !participants.includes(uid) &&
    !approvers.includes(uid)
  ) {
    throw new HttpsError(
      "permission-denied",
      "غير مصرح لك بالتعليق على هذا الطلب. | Not authorized to comment on this request.",
    );
  }

  const actorData = actorDoc.exists ? actorDoc.data()! : {};
  const authorNameAr = String(
    actorData.userNameAr || context.auth.token.userNameAr || uid,
  );
  const authorNameEn = String(
    actorData.userNameEn || context.auth.token.userNameEn || authorNameAr,
  );

  const commentObj = {
    commentId: `CMT-${uuidv4().substring(0, 8).toUpperCase()}`,
    authorId: uid,
    authorNameAr,
    authorNameEn,
    text: cleanText,
    createdAt: new Date().toISOString(),
  };

  const instanceRef = db.collection("workflowInstances").doc(instanceId.trim());
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(instanceRef);
    if (!snap.exists) {
      throw new HttpsError("not-found", "Workflow instance not found.");
    }
    const existingComments = Array.isArray(snap.data()?.comments)
      ? [...snap.data()!.comments]
      : [];
    const nextComments = [...existingComments, commentObj].slice(-100);
    tx.update(instanceRef, {
      comments: nextComments,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  const notifyTargets = Array.from(
    new Set([inst.requesterId, ...approvers].filter((id) => id && id !== uid)),
  );
  if (notifyTargets.length > 0) {
    await notifyUsersSafe(
      notifyTargets,
      `تعليق جديد على الطلب ${inst.referenceNo}`,
      `New comment on ${inst.referenceNo}`,
      `${authorNameAr}: ${cleanText.slice(0, 120)}`,
      `${authorNameEn}: ${cleanText.slice(0, 120)}`,
      {
        instanceId: instanceId.trim(),
        referenceNo: String(inst.referenceNo || ""),
        type: "WORKFLOW_COMMENT",
      },
    );
  }

  return { success: true, comment: commentObj };
});

/**
 * bulkApproveWorkflowInstances — batch approves up to 25 pending workflow instances
 * assigned to the caller (or any pending instance for ADMIN), evaluating conditional steps
 * and OOO delegations per instance.
 */
export const bulkApproveWorkflowInstances = onCallGen2(
  async (data, context) => {
    if (!context.auth) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }

    const { instanceIds, comment } = data || {};
    if (!Array.isArray(instanceIds) || instanceIds.length === 0) {
      throw new HttpsError(
        "invalid-argument",
        "instanceIds must be a non-empty array.",
      );
    }

    const cleanIds = Array.from(
      new Set(
        instanceIds
          .filter(
            (id): id is string =>
              typeof id === "string" && id.trim().length > 0,
          )
          .map((id) => id.trim()),
      ),
    ).slice(0, 25);

    const actorId = context.auth.uid;
    const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
    const cleanComment =
      typeof comment === "string" ? comment.trim().slice(0, 500) : "";

    const actorDoc = await db.collection("users").doc(actorId).get();
    const actorData = actorDoc.exists ? actorDoc.data()! : {};
    const actorNameAr = String(
      actorData.userNameAr || context.auth.token.userNameAr || actorId,
    );
    const actorNameEn = String(
      actorData.userNameEn || context.auth.token.userNameEn || actorNameAr,
    );

    const approvedIds: string[] = [];
    const failed: Array<{ instanceId: string; reason: string }> = [];

    for (const id of cleanIds) {
      try {
        const ref = db.collection("workflowInstances").doc(id);
        const preDoc = await ref.get();
        if (!preDoc.exists) {
          failed.push({ instanceId: id, reason: "Not found" });
          continue;
        }
        const preData = preDoc.data()!;
        if (preData.status !== "PendingApproval") {
          failed.push({ instanceId: id, reason: "Not pending approval" });
          continue;
        }
        const curApprovers: string[] = Array.isArray(preData.currentApproverIds)
          ? preData.currentApproverIds
          : [];
        if (!isAdmin && !curApprovers.includes(actorId)) {
          failed.push({ instanceId: id, reason: "Not assigned approver" });
          continue;
        }

        const steps: ApprovalStepDefinition[] = Array.isArray(
          preData.approvalStepsSnapshot,
        )
          ? preData.approvalStepsSnapshot
          : [];
        const curIdx =
          typeof preData.currentStepIndex === "number"
            ? preData.currentStepIndex
            : 0;
        const nowIso = new Date().toISOString();

        const preFormData =
          preData.formData && typeof preData.formData === "object"
            ? (preData.formData as Record<string, unknown>)
            : {};
        const { matchedIndex, skippedEntries } = findNextMatchingStep(
          steps,
          curIdx + 1,
          preFormData,
          nowIso,
        );

        let nextApprovers: string[] = [];
        let nextDelegationMap: Record<string, string> = {};
        if (matchedIndex !== null) {
          const reqUserDoc = await db
            .collection("users")
            .doc(preData.requesterId)
            .get();
          const reqUserData = reqUserDoc.exists
            ? (reqUserDoc.data() as Record<string, unknown>)
            : {
                branchId: preData.branchId,
                departmentId: preData.requesterDepartmentId,
              };
          const resolved = await resolveStepApproversWithDelegations(
            steps[matchedIndex],
            reqUserData,
            preData.departmentId || null,
            preData.procedureId || null,
          );
          if (resolved.approverIds.length === 0) {
            failed.push({
              instanceId: id,
              reason: "Could not resolve next step approver",
            });
            continue;
          }
          nextApprovers = resolved.approverIds;
          nextDelegationMap = resolved.delegatedFromMap;
        }

        await db.runTransaction(async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists || snap.data()!.status !== "PendingApproval") {
            throw new Error("State changed");
          }
          const inst = snap.data()!;
          const history = Array.isArray(inst.approvalHistory)
            ? [...inst.approvalHistory]
            : [];
          const step = steps[curIdx];
          const existingDelMap: Record<string, string> =
            inst.delegatedFromMap && typeof inst.delegatedFromMap === "object"
              ? (inst.delegatedFromMap as Record<string, string>)
              : {};
          const delegatedFromUserId = existingDelMap[actorId] || null;

          history.push({
            stepIndex: curIdx,
            stepNameAr: step?.nameAr || `المرحلة ${curIdx + 1}`,
            stepNameEn: step?.nameEn || `Step ${curIdx + 1}`,
            actorId,
            actorNameAr,
            actorNameEn,
            action: "APPROVED",
            comment: cleanComment,
            ...(delegatedFromUserId ? { delegatedFromUserId } : {}),
            timestamp: nowIso,
          });
          if (skippedEntries.length > 0) {
            history.push(...skippedEntries);
          }

          const participants = new Set<string>(
            Array.isArray(inst.participantIds) ? inst.participantIds : [],
          );
          participants.add(actorId);
          nextApprovers.forEach((p) => participants.add(p));
          Object.values(nextDelegationMap).forEach((p) => participants.add(p));

          const isFinal = matchedIndex === null;
          tx.update(ref, {
            status: isFinal ? "Approved" : "PendingApproval",
            currentStepIndex: isFinal ? steps.length : matchedIndex,
            currentApproverIds: nextApprovers,
            delegatedFromMap: nextDelegationMap,
            participantIds: Array.from(participants),
            slaDueAt: isFinal
              ? null
              : computeSlaDueAt(steps[matchedIndex].slaHours),
            completedAt: isFinal ? nowIso : null,
            approvalHistory: history,
            updatedAt: FieldValue.serverTimestamp(),
          });
        });

        approvedIds.push(id);
      } catch (err) {
        failed.push({
          instanceId: id,
          reason: err instanceof Error ? err.message : "Failed",
        });
      }
    }

    await logAuditSafe({
      userId: actorId,
      userRole: context.auth.token.role || "SUPERVISOR",
      action: "WORKFLOW_BULK_APPROVED",
      entityType: "WORKFLOW",
      entityId: "BULK",
      details: {
        approvedCount: approvedIds.length,
        failedCount: failed.length,
      },
    });

    return { success: true, approvedIds, failed };
  },
);
