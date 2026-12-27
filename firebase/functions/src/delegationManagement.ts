import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import { sanitizeStringList } from "./config/workflowResolver";

const MAX_REASON_LEN = 400;

function parseIsoDate(raw: unknown, fieldName: string): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new HttpsError("invalid-argument", `${fieldName} is required.`);
  }
  const ms = Date.parse(raw.trim());
  if (Number.isNaN(ms)) {
    throw new HttpsError(
      "invalid-argument",
      `${fieldName} must be a valid ISO date string.`,
    );
  }
  return new Date(ms).toISOString();
}

/**
 * Checks whether assigning delegatorUserId -> delegateUserId would create a delegation cycle
 * among currently active delegations.
 */
async function wouldCreateDelegationCycle(
  delegatorUserId: string,
  delegateUserId: string,
): Promise<boolean> {
  let cursor: string | null = delegateUserId;
  const visited = new Set<string>([delegatorUserId]);
  for (let hop = 0; hop < 8 && cursor; hop++) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    const snap = await db
      .collection("approvalDelegations")
      .where("delegatorUserId", "==", cursor)
      .where("isActive", "==", true)
      .limit(5)
      .get();
    const next = snap.docs
      .map((d) => d.data()?.delegateUserId)
      .find(
        (id): id is string => typeof id === "string" && id.trim().length > 0,
      );
    cursor = next || null;
  }
  return false;
}

/**
 * saveApprovalDelegation — creates or updates an Out-of-Office (OOO) approval delegation.
 * Any authenticated user can delegate their own approvals; Admins can configure for any user.
 */
export const saveApprovalDelegation = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }

  const callerUid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;

  const {
    delegationId,
    delegatorUserId,
    delegateUserId,
    startsAt,
    endsAt,
    procedureIds,
    reason,
    isActive,
  } = data || {};

  const resolvedDelegatorId =
    isAdmin && typeof delegatorUserId === "string" && delegatorUserId.trim()
      ? delegatorUserId.trim().slice(0, 128)
      : callerUid;

  if (!isAdmin && delegatorUserId && delegatorUserId !== callerUid) {
    throw new HttpsError(
      "permission-denied",
      "يمكنك تفويض صلاحياتك فقط. | You can only configure delegations for yourself.",
    );
  }

  if (typeof delegateUserId !== "string" || !delegateUserId.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "يجب اختيار الموظف المفوّض. | Delegate user is required.",
    );
  }
  const cleanDelegateId = delegateUserId.trim().slice(0, 128);

  if (cleanDelegateId === resolvedDelegatorId) {
    throw new HttpsError(
      "invalid-argument",
      "لا يمكن تفويض نفسك. | You cannot delegate approvals to yourself.",
    );
  }

  const startsIso = parseIsoDate(startsAt, "startsAt");
  const endsIso = parseIsoDate(endsAt, "endsAt");
  if (Date.parse(endsIso) <= Date.parse(startsIso)) {
    throw new HttpsError(
      "invalid-argument",
      "تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية. | End date must be after start date.",
    );
  }

  const [delegatorDoc, delegateDoc] = await Promise.all([
    db.collection("users").doc(resolvedDelegatorId).get(),
    db.collection("users").doc(cleanDelegateId).get(),
  ]);

  if (!delegateDoc.exists || delegateDoc.data()?.isActive === false) {
    throw new HttpsError(
      "not-found",
      "الموظف المفوّض غير موجود أو غير نشط. | Delegate user not found or inactive.",
    );
  }

  const activeFlag = isActive !== false;
  if (
    activeFlag &&
    (await wouldCreateDelegationCycle(resolvedDelegatorId, cleanDelegateId))
  ) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن إنشاء تفويض دائري بين الموظفين. | Circular delegation detected.",
    );
  }

  const cleanProcedureIds = sanitizeStringList(procedureIds, 30);
  const cleanReason =
    typeof reason === "string" ? reason.trim().slice(0, MAX_REASON_LEN) : "";
  const nowIso = new Date().toISOString();

  const delegatorData = delegatorDoc.exists ? delegatorDoc.data()! : {};
  const delegateData = delegateDoc.data()!;

  const docId =
    typeof delegationId === "string" && delegationId.trim()
      ? delegationId.trim().slice(0, 64)
      : `DEL-${uuidv4().substring(0, 10).toUpperCase()}`;

  const ref = db.collection("approvalDelegations").doc(docId);
  const existing = await ref.get();
  if (existing.exists) {
    const prev = existing.data()!;
    if (!isAdmin && prev.delegatorUserId !== callerUid) {
      throw new HttpsError(
        "permission-denied",
        "غير مصرح لك بتعديل هذا التفويض. | Not authorized to update this delegation.",
      );
    }
  }

  await ref.set(
    {
      delegationId: docId,
      delegatorUserId: resolvedDelegatorId,
      delegatorNameAr: String(
        delegatorData.userNameAr ||
          delegatorData.username ||
          resolvedDelegatorId,
      ),
      delegatorNameEn: String(
        delegatorData.userNameEn ||
          delegatorData.userNameAr ||
          resolvedDelegatorId,
      ),
      delegateUserId: cleanDelegateId,
      delegateNameAr: String(
        delegateData.userNameAr || delegateData.username || cleanDelegateId,
      ),
      delegateNameEn: String(
        delegateData.userNameEn || delegateData.userNameAr || cleanDelegateId,
      ),
      startsAt: startsIso,
      endsAt: endsIso,
      procedureIds: cleanProcedureIds,
      reason: cleanReason,
      isActive: activeFlag,
      createdBy: existing.exists ? existing.data()!.createdBy : callerUid,
      createdAt: existing.exists ? existing.data()!.createdAt : nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await logAuditSafe({
    userId: callerUid,
    userRole: context.auth.token.role || "SUPERVISOR",
    action: existing.exists ? "DELEGATION_UPDATED" : "DELEGATION_CREATED",
    entityType: "WORKFLOW",
    entityId: docId,
    details: {
      delegatorUserId: resolvedDelegatorId,
      delegateUserId: cleanDelegateId,
      startsAt: startsIso,
      endsAt: endsIso,
      procedureIdsCount: cleanProcedureIds.length,
    },
  });

  return { success: true, delegationId: docId };
});

/**
 * revokeApprovalDelegation — immediately deactivates an active OOO delegation.
 */
export const revokeApprovalDelegation = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { delegationId } = data || {};
  if (typeof delegationId !== "string" || !delegationId.trim()) {
    throw new HttpsError("invalid-argument", "delegationId is required.");
  }

  const callerUid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
  const ref = db.collection("approvalDelegations").doc(delegationId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Delegation not found.");
  }

  const del = snap.data()!;
  if (!isAdmin && del.delegatorUserId !== callerUid) {
    throw new HttpsError(
      "permission-denied",
      "فقط صاحب التفويض أو المسؤول يمكنه إلغاؤه. | Only the delegator or Admin can revoke this delegation.",
    );
  }

  await ref.update({
    isActive: false,
    revokedAt: new Date().toISOString(),
    revokedBy: callerUid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: callerUid,
    userRole: context.auth.token.role || "SUPERVISOR",
    action: "DELEGATION_REVOKED",
    entityType: "WORKFLOW",
    entityId: ref.id,
  });

  return { success: true };
});
