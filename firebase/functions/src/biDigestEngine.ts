import { FieldValue } from "firebase-admin/firestore";
import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import { buildAndPersistAnalyticsSnapshot } from "./biManagement";

export interface ExecutiveDigestSummary {
  sentAt: string;
  recipientCount: number;
  fieldCompletionPercent: number;
  slaCompliancePercent: number;
  avgTurnaroundHours: number;
  totalRecords: number;
  totalWorkflows: number;
}

/**
 * Generates a fresh consolidated BI snapshot and sends a bilingual Executive KPI Digest
 * via in-app + FCM push notifications to Admins, Supervisors, and BI-enabled leaders.
 */
export async function generateAndSendExecutiveBiDigest(
  triggeredBy: string,
): Promise<ExecutiveDigestSummary> {
  const snap = await buildAndPersistAnalyticsSnapshot(triggeredBy);

  const usersSnap = await db.collection("users").limit(500).get();
  const rolesSnap = await db.collection("roles").limit(200).get();

  const biRoleIds = new Set<string>();
  rolesSnap.docs.forEach((d) => {
    const r = d.data();
    if (r.isActive !== false && r.permissions?.canViewBi === true) {
      biRoleIds.add(d.id);
    }
  });

  const recipientIds: string[] = [];
  usersSnap.docs.forEach((d) => {
    const u = d.data();
    if (u.isActive === false) return;
    const isLeader =
      u.role === USER_ROLES.ADMIN || u.role === USER_ROLES.SUPERVISOR;
    const customRoles = Array.isArray(u.customRoleIds) ? u.customRoleIds : [];
    const hasBiRole = customRoles.some(
      (rId) => typeof rId === "string" && biRoleIds.has(rId),
    );
    if (isLeader || hasBiRole) {
      recipientIds.push(d.id);
    }
  });

  const titleAr = `الملخص التنفيذي الأسبوعي للبوابة (${snap.dateKey})`;
  const titleEn = `Weekly Executive BI Digest (${snap.dateKey})`;
  const bodyAr = `الإنجاز الميداني: ${snap.fieldCompletionPercent}% (${snap.totalRecords} سجل) • التزام SLA: ${snap.slaCompliancePercent}% • متوسط الاعتماد: ${snap.avgTurnaroundHours} ساعة (${snap.totalWorkflows} طلب).`;
  const bodyEn = `Field Completion: ${snap.fieldCompletionPercent}% (${snap.totalRecords} records) • SLA Compliance: ${snap.slaCompliancePercent}% • Avg Turnaround: ${snap.avgTurnaroundHours}h (${snap.totalWorkflows} requests).`;

  await Promise.allSettled(
    recipientIds.map((uid) =>
      sendNotificationInternal(uid, titleAr, titleEn, bodyAr, bodyEn, {
        type: "EXECUTIVE_BI_DIGEST",
        dateKey: snap.dateKey,
      }),
    ),
  );

  const sentAt = new Date().toISOString();
  await db.collection("analyticsSnapshots").doc("latest_digest").set({
    snapshotId: "latest_digest",
    dateKey: snap.dateKey,
    sentAt,
    triggeredBy,
    recipientCount: recipientIds.length,
    titleAr,
    titleEn,
    bodyAr,
    bodyEn,
    fieldCompletionPercent: snap.fieldCompletionPercent,
    slaCompliancePercent: snap.slaCompliancePercent,
    avgTurnaroundHours: snap.avgTurnaroundHours,
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {
    sentAt,
    recipientCount: recipientIds.length,
    fieldCompletionPercent: snap.fieldCompletionPercent,
    slaCompliancePercent: snap.slaCompliancePercent,
    avgTurnaroundHours: snap.avgTurnaroundHours,
    totalRecords: snap.totalRecords,
    totalWorkflows: snap.totalWorkflows,
  };
}

/**
 * sendExecutiveBiDigestNow — Admin / Cross-Department BI leader callable to dispatch
 * the bilingual Executive KPI Digest immediately.
 */
export const sendExecutiveBiDigestNow = onCallGen2(async (_data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const token = context.auth.token;
  if (token.role !== USER_ROLES.ADMIN && token.canViewAllDepartments !== true) {
    throw new HttpsError(
      "permission-denied",
      "إرسال الملخص التنفيذي يتطلب صلاحية الإدارة أو عرض جميع الأقسام. | Admin or cross-department BI permission required.",
    );
  }

  const summary = await generateAndSendExecutiveBiDigest(context.auth.uid);

  await logAuditSafe({
    userId: context.auth.uid,
    userRole: token.role || "ADMIN",
    action: "EXECUTIVE_BI_DIGEST_SENT",
    entityType: "BI_DIGEST",
    entityId: summary.sentAt.slice(0, 10),
    details: { ...summary },
  });

  return { success: true, ...summary };
});
