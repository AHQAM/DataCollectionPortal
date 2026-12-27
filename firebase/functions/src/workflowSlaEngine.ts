import { FieldValue } from "firebase-admin/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import { ApprovalStepDefinition } from "./config/workflowResolver";

const REMINDER_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export interface SlaSweepSummary {
  checked: number;
  overdue: number;
  reminded: number;
  escalated: number;
}

async function resolveEscalationTargets(
  step: ApprovalStepDefinition,
  currentApproverIds: string[],
  departmentId: string | null,
): Promise<string[]> {
  const action = step.escalationAction || "NOTIFY_ONLY";
  const targets = new Set<string>();

  if (action === "ESCALATE_TO_USER" && step.escalationUserId) {
    const uDoc = await db.collection("users").doc(step.escalationUserId).get();
    if (uDoc.exists && uDoc.data()?.isActive !== false) {
      targets.add(uDoc.id);
    }
  } else if (action === "ESCALATE_TO_MANAGER") {
    for (const approverId of currentApproverIds.slice(0, 5)) {
      const aDoc = await db.collection("users").doc(approverId).get();
      const mgrId = aDoc.exists ? aDoc.data()?.managerId : null;
      if (typeof mgrId === "string" && mgrId.trim()) {
        const mDoc = await db.collection("users").doc(mgrId.trim()).get();
        if (mDoc.exists && mDoc.data()?.isActive !== false) {
          targets.add(mDoc.id);
        }
      }
    }
  } else if (action === "ESCALATE_TO_DEPT_HEAD") {
    const targetDeptId = step.approverDepartmentId || departmentId;
    if (targetDeptId) {
      const dDoc = await db.collection("departments").doc(targetDeptId).get();
      const headId = dDoc.exists ? dDoc.data()?.headUserId : null;
      if (typeof headId === "string" && headId.trim()) {
        targets.add(headId.trim());
      }
    }
  }

  return Array.from(targets).filter((id) => !currentApproverIds.includes(id));
}

/**
 * Pure sweep routine used by both the hourly Cloud Scheduler job and manual Admin trigger.
 */
export async function processWorkflowSlaSweep(
  nowMs = Date.now(),
): Promise<SlaSweepSummary> {
  const pendingSnap = await db
    .collection("workflowInstances")
    .where("status", "==", "PendingApproval")
    .limit(500)
    .get();

  const summary: SlaSweepSummary = {
    checked: pendingSnap.docs.length,
    overdue: 0,
    reminded: 0,
    escalated: 0,
  };

  const nowIso = new Date(nowMs).toISOString();

  for (const docSnap of pendingSnap.docs) {
    const inst = docSnap.data();
    if (typeof inst.slaDueAt !== "string") continue;
    const dueMs = Date.parse(inst.slaDueAt);
    if (Number.isNaN(dueMs) || dueMs > nowMs) continue;

    summary.overdue += 1;

    const steps: ApprovalStepDefinition[] = Array.isArray(
      inst.approvalStepsSnapshot,
    )
      ? inst.approvalStepsSnapshot
      : [];
    const stepIdx =
      typeof inst.currentStepIndex === "number" ? inst.currentStepIndex : 0;
    const step = steps[stepIdx];
    const currentApprovers: string[] = Array.isArray(inst.currentApproverIds)
      ? inst.currentApproverIds
      : [];

    const updates: Record<string, unknown> = {
      isOverdue: true,
      updatedAt: FieldValue.serverTimestamp(),
    };
    let shouldWrite = inst.isOverdue !== true;

    // 1. Throttled overdue reminder to current approvers
    const lastRemMs =
      typeof inst.lastReminderAt === "string"
        ? Date.parse(inst.lastReminderAt)
        : 0;
    const needsReminder =
      currentApprovers.length > 0 &&
      (!lastRemMs ||
        Number.isNaN(lastRemMs) ||
        nowMs - lastRemMs >= REMINDER_COOLDOWN_MS);

    if (needsReminder) {
      await Promise.allSettled(
        currentApprovers.map((uid) =>
          sendNotificationInternal(
            uid,
            `تذكير بتأخر الاعتماد: ${inst.procedureTitleAr || ""}`,
            `Overdue Approval Reminder: ${inst.procedureTitleEn || ""}`,
            `تجاوز الطلب ${inst.referenceNo} مهلة الاعتماد المحددة (SLA). يرجى المراجعة.`,
            `Request ${inst.referenceNo} has exceeded its SLA deadline. Please review.`,
            {
              instanceId: docSnap.id,
              referenceNo: String(inst.referenceNo || ""),
              type: "WORKFLOW_SLA_REMINDER",
            },
          ),
        ),
      );
      updates.lastReminderAt = nowIso;
      shouldWrite = true;
      summary.reminded += 1;
    }

    // 2. Configurable auto-escalation when enabled on the step
    const escAction = step?.escalationAction || "NOTIFY_ONLY";
    const escDelayMs =
      typeof step?.escalateAfterHours === "number" &&
      step.escalateAfterHours >= 0
        ? step.escalateAfterHours * 60 * 60 * 1000
        : 0;
    const alreadyEscalatedStep = inst.escalatedStepIndex === stepIdx;

    if (
      step &&
      escAction !== "NOTIFY_ONLY" &&
      !alreadyEscalatedStep &&
      nowMs >= dueMs + escDelayMs
    ) {
      const escalationTargets = await resolveEscalationTargets(
        step,
        currentApprovers,
        inst.departmentId || null,
      );

      if (escalationTargets.length > 0) {
        const nextApprovers = Array.from(
          new Set([...currentApprovers, ...escalationTargets]),
        );
        const nextParticipants = Array.from(
          new Set([...(inst.participantIds || []), ...escalationTargets]),
        );
        const history = Array.isArray(inst.approvalHistory)
          ? [...inst.approvalHistory]
          : [];
        history.push({
          stepIndex: stepIdx,
          stepNameAr: step.nameAr || `المرحلة ${stepIdx + 1}`,
          stepNameEn: step.nameEn || `Step ${stepIdx + 1}`,
          actorId: "SYSTEM_SLA",
          actorNameAr: "محرك التصعيد التلقائي (SLA)",
          actorNameEn: "Automated SLA Escalation",
          action: "ESCALATED",
          comment: `Escalated (${escAction}) after SLA breach`,
          timestamp: nowIso,
        });

        updates.currentApproverIds = nextApprovers;
        updates.participantIds = nextParticipants;
        updates.approvalHistory = history;
        updates.escalatedAt = nowIso;
        updates.escalatedStepIndex = stepIdx;
        updates.escalationCount =
          (typeof inst.escalationCount === "number"
            ? inst.escalationCount
            : 0) + 1;
        shouldWrite = true;
        summary.escalated += 1;

        await Promise.allSettled(
          escalationTargets.map((uid) =>
            sendNotificationInternal(
              uid,
              `تصعيد تلقائي لطلب متأخر: ${inst.procedureTitleAr || ""}`,
              `Escalated Overdue Request: ${inst.procedureTitleEn || ""}`,
              `تم تصعيد الطلب ${inst.referenceNo} إليك تلقائياً بسبب تجاوز مهلة الاعتماد.`,
              `Request ${inst.referenceNo} was automatically escalated to you due to SLA breach.`,
              {
                instanceId: docSnap.id,
                referenceNo: String(inst.referenceNo || ""),
                type: "WORKFLOW_SLA_ESCALATION",
              },
            ),
          ),
        );

        await logAuditSafe({
          userId: "SYSTEM_SLA",
          userRole: "ADMIN",
          action: "WORKFLOW_SLA_ESCALATED",
          entityType: "WORKFLOW",
          entityId: docSnap.id,
          details: {
            referenceNo: inst.referenceNo,
            stepIndex: stepIdx,
            escalationAction: escAction,
            escalationTargets,
          },
        });
      }
    }

    if (shouldWrite) {
      await docSnap.ref.update(updates);
    }
  }

  return summary;
}

/**
 * Scheduled Gen 2 Cloud Function: runs every hour to send overdue reminders & process SLA escalations.
 */
export const checkWorkflowSlaScheduled = onSchedule(
  {
    schedule: "every 60 minutes",
    memory: "256MiB",
    timeoutSeconds: 120,
  },
  async () => {
    const summary = await processWorkflowSlaSweep();
    console.log("[WorkflowSLA] Scheduled sweep completed:", summary);
  },
);

/**
 * Manual trigger callable for Admins / Procedure Managers to execute an immediate SLA sweep.
 */
export const runWorkflowSlaCheckNow = onCallGen2(async (_data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const token = context.auth.token;
  if (token.role !== USER_ROLES.ADMIN && token.canManageProcedures !== true) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إدارة الإجراءات مطلوبة لتشغيل فحص المهلة. | Procedure management permission required.",
    );
  }

  const summary = await processWorkflowSlaSweep();

  await logAuditSafe({
    userId: context.auth.uid,
    userRole: token.role || "ADMIN",
    action: "WORKFLOW_SLA_MANUAL_SWEEP",
    entityType: "WORKFLOW",
    entityId: "SLA_SWEEP",
    details: { ...summary },
  });

  return { success: true, ...summary };
});
