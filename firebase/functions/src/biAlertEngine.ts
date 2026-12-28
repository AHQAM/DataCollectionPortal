import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import { sanitizeStringList } from "./config/workflowResolver";
import { dispatchWebhookEventInternal } from "./webhookEngine";

export const VALID_BI_ALERT_METRICS = [
  "SLA_COMPLIANCE_BELOW",
  "OVERDUE_WORKFLOWS_ABOVE",
  "CAMPAIGN_COMPLETION_BELOW",
  "FIELD_NUMERIC_ABOVE",
  "FIELD_NUMERIC_BELOW",
] as const;

export type BiAlertMetricType = (typeof VALID_BI_ALERT_METRICS)[number];

export interface BiAlertRuleDoc {
  ruleId: string;
  nameAr: string;
  nameEn: string;
  metricType: BiAlertMetricType;
  threshold: number;
  fieldKey?: string | null;
  departmentId?: string | null;
  branchId?: string | null;
  requestId?: string | null;
  cooldownHours: number;
  recipientUserIds: string[];
  notifyDepartmentHead: boolean;
  isActive: boolean;
  lastTriggeredAt?: string | null;
  lastEvaluatedValue?: number | null;
  createdBy: string;
  createdAt: string;
}

function checkBiManager(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const token = context.auth.token;
  if (
    token.role !== USER_ROLES.ADMIN &&
    token.canViewBi !== true &&
    token.canViewAllDepartments !== true
  ) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إدارة تنبيهات ذكاء الأعمال مطلوبة. | BI alert management permission required.",
    );
  }
}

function toFiniteNum(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const n = Number(val.trim());
    if (Number.isFinite(n)) return n;
  }
  return null;
}

export function isMetricBreached(
  metricType: BiAlertMetricType,
  value: number,
  threshold: number,
): boolean {
  switch (metricType) {
    case "SLA_COMPLIANCE_BELOW":
    case "CAMPAIGN_COMPLETION_BELOW":
    case "FIELD_NUMERIC_BELOW":
      return value < threshold;
    case "OVERDUE_WORKFLOWS_ABOVE":
    case "FIELD_NUMERIC_ABOVE":
      return value > threshold;
    default:
      return false;
  }
}

/**
 * saveBiAlertRule — creates or updates a configurable KPI threshold alert rule.
 */
export const saveBiAlertRule = onCallGen2(async (data, context) => {
  checkBiManager(context);

  const {
    ruleId,
    nameAr,
    nameEn,
    metricType,
    threshold,
    fieldKey,
    departmentId,
    branchId,
    requestId,
    cooldownHours,
    recipientUserIds,
    notifyDepartmentHead,
    isActive,
  } = data || {};

  if (typeof nameAr !== "string" || !nameAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "اسم قاعدة التنبيه مطلوب. | Alert rule name is required.",
    );
  }
  if (
    typeof metricType !== "string" ||
    !(VALID_BI_ALERT_METRICS as readonly string[]).includes(metricType)
  ) {
    throw new HttpsError("invalid-argument", "Invalid BI alert metricType.");
  }

  const numThreshold = toFiniteNum(threshold);
  if (numThreshold === null) {
    throw new HttpsError(
      "invalid-argument",
      "threshold must be a finite number.",
    );
  }

  const cleanFieldKey =
    typeof fieldKey === "string" && fieldKey.trim()
      ? fieldKey
          .trim()
          .replace(/[^a-zA-Z0-9_]/g, "_")
          .slice(0, 64)
      : null;

  if (
    (metricType === "FIELD_NUMERIC_ABOVE" ||
      metricType === "FIELD_NUMERIC_BELOW") &&
    !cleanFieldKey
  ) {
    throw new HttpsError(
      "invalid-argument",
      "fieldKey is required for field numeric alerts.",
    );
  }

  const rawCooldown = toFiniteNum(cooldownHours);
  const cleanCooldown =
    rawCooldown !== null && rawCooldown >= 1 && rawCooldown <= 168
      ? Math.round(rawCooldown)
      : 12;

  const cleanRecipients = sanitizeStringList(recipientUserIds, 30);
  const uid = context.auth!.uid;
  const isUpdate = typeof ruleId === "string" && ruleId.trim().length > 0;
  const docId = isUpdate
    ? ruleId.trim().slice(0, 64)
    : `BIALERT-${uuidv4().substring(0, 8).toUpperCase()}`;

  const ref = db.collection("biAlertRules").doc(docId);
  const nowIso = new Date().toISOString();

  await ref.set(
    {
      ruleId: docId,
      nameAr: nameAr.trim().slice(0, 160),
      nameEn:
        typeof nameEn === "string" && nameEn.trim()
          ? nameEn.trim().slice(0, 160)
          : nameAr.trim().slice(0, 160),
      metricType: metricType as BiAlertMetricType,
      threshold: numThreshold,
      fieldKey: cleanFieldKey,
      departmentId:
        typeof departmentId === "string" && departmentId.trim()
          ? departmentId.trim().slice(0, 64)
          : null,
      branchId:
        typeof branchId === "string" && branchId.trim()
          ? branchId.trim().slice(0, 64)
          : null,
      requestId:
        typeof requestId === "string" && requestId.trim()
          ? requestId.trim().slice(0, 64)
          : null,
      cooldownHours: cleanCooldown,
      recipientUserIds: cleanRecipients.length > 0 ? cleanRecipients : [uid],
      notifyDepartmentHead: Boolean(notifyDepartmentHead),
      isActive: isActive !== false,
      createdBy: uid,
      createdAt: nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await logAuditSafe({
    userId: uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: isUpdate ? "BI_ALERT_RULE_UPDATED" : "BI_ALERT_RULE_CREATED",
    entityType: "SYSTEM",
    entityId: docId,
    details: { metricType, threshold: numThreshold },
  });

  return { success: true, ruleId: docId };
});

/**
 * deleteBiAlertRule — deletes a configured BI alert rule.
 */
export const deleteBiAlertRule = onCallGen2(async (data, context) => {
  checkBiManager(context);

  const { ruleId } = data || {};
  if (typeof ruleId !== "string" || !ruleId.trim()) {
    throw new HttpsError("invalid-argument", "ruleId is required.");
  }

  const ref = db.collection("biAlertRules").doc(ruleId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "BI alert rule not found.");
  }

  await ref.delete();
  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "BI_ALERT_RULE_DELETED",
    entityType: "SYSTEM",
    entityId: ref.id,
  });

  return { success: true };
});

/**
 * evaluateBiAlertRulesInternal — evaluates all active BI KPI alert rules against live Firestore data.
 * Designed to run both on-demand (Admin/BI Manager) and via GitHub Actions scheduled-portal-jobs.
 */
export async function evaluateBiAlertRulesInternal(
  nowMs: number = Date.now(),
): Promise<{
  evaluated: number;
  triggered: number;
  skippedCooldown: number;
}> {
  const rulesSnap = await db
    .collection("biAlertRules")
    .where("isActive", "==", true)
    .limit(100)
    .get();

  if (rulesSnap.empty) {
    return { evaluated: 0, triggered: 0, skippedCooldown: 0 };
  }

  const [recordsSnap, workflowsSnap, responsesSnap, deptsSnap] =
    await Promise.all([
      db.collection("records").limit(2000).get(),
      db.collection("workflowInstances").limit(2000).get(),
      db.collection("responses").limit(2000).get(),
      db.collection("departments").limit(200).get(),
    ]);

  const allRecords = recordsSnap.docs.map(
    (d) => d.data() as Record<string, unknown>,
  );
  const allWorkflows = workflowsSnap.docs.map(
    (d) => d.data() as Record<string, unknown>,
  );
  const allResponses = responsesSnap.docs.map(
    (d) => d.data() as Record<string, unknown>,
  );
  const deptHeadMap = new Map<string, string>();
  deptsSnap.docs.forEach((d) => {
    const headId = d.data()?.headUserId;
    if (typeof headId === "string" && headId.trim()) {
      deptHeadMap.set(d.id, headId.trim());
    }
  });

  const nowIso = new Date(nowMs).toISOString();
  let evaluated = 0;
  let triggered = 0;
  let skippedCooldown = 0;

  for (const ruleDoc of rulesSnap.docs) {
    const rule = ruleDoc.data() as BiAlertRuleDoc;
    evaluated++;

    let currentVal: number | null = null;

    if (
      rule.metricType === "SLA_COMPLIANCE_BELOW" ||
      rule.metricType === "OVERDUE_WORKFLOWS_ABOVE"
    ) {
      const scopedWfs = allWorkflows.filter((w) => {
        if (rule.departmentId && w.departmentId !== rule.departmentId) {
          return false;
        }
        if (rule.branchId && w.branchId !== rule.branchId) return false;
        return true;
      });
      const overdue = scopedWfs.filter((w) => {
        if (w.status !== "PendingApproval") return false;
        if (w.isOverdue === true) return true;
        return typeof w.slaDueAt === "string" && Date.parse(w.slaDueAt) < nowMs;
      }).length;

      if (rule.metricType === "OVERDUE_WORKFLOWS_ABOVE") {
        currentVal = overdue;
      } else {
        const pendingOrDone = scopedWfs.length;
        currentVal =
          pendingOrDone > 0
            ? Math.round(((pendingOrDone - overdue) / pendingOrDone) * 100)
            : 100;
      }
    } else if (rule.metricType === "CAMPAIGN_COMPLETION_BELOW") {
      const scopedRecs = allRecords.filter((r) => {
        if (rule.branchId && r.branchId !== rule.branchId) return false;
        if (rule.requestId && r.requestId !== rule.requestId) return false;
        return true;
      });
      if (scopedRecs.length > 0) {
        const done = scopedRecs.filter(
          (r) =>
            r.recordStatus === "Completed" || r.recordStatus === "Submitted",
        ).length;
        currentVal = Math.round((done / scopedRecs.length) * 100);
      }
    } else if (
      (rule.metricType === "FIELD_NUMERIC_ABOVE" ||
        rule.metricType === "FIELD_NUMERIC_BELOW") &&
      rule.fieldKey
    ) {
      const vals: number[] = [];
      for (const resp of allResponses) {
        if (rule.branchId && resp.branchId !== rule.branchId) continue;
        if (rule.requestId && resp.requestId !== rule.requestId) continue;
        const answers = (resp.data || resp.answers) as
          Record<string, unknown> | undefined;
        if (!answers || typeof answers !== "object") continue;
        const n = toFiniteNum(answers[rule.fieldKey]);
        if (n !== null) vals.push(n);
      }
      if (vals.length > 0) {
        currentVal =
          Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) /
          100;
      }
    }

    if (currentVal === null) continue;

    const breached = isMetricBreached(
      rule.metricType,
      currentVal,
      rule.threshold,
    );

    const lastTrigMs =
      typeof rule.lastTriggeredAt === "string"
        ? Date.parse(rule.lastTriggeredAt)
        : NaN;
    const cooldownMs = (rule.cooldownHours || 12) * 3600_000;
    const inCooldown =
      !Number.isNaN(lastTrigMs) && nowMs - lastTrigMs < cooldownMs;

    if (breached && inCooldown) {
      skippedCooldown++;
      await ruleDoc.ref.update({
        lastEvaluatedValue: currentVal,
        updatedAt: FieldValue.serverTimestamp(),
      });
      continue;
    }

    if (breached) {
      triggered++;
      const recipientSet = new Set<string>(rule.recipientUserIds || []);
      if (rule.notifyDepartmentHead && rule.departmentId) {
        const head = deptHeadMap.get(rule.departmentId);
        if (head) recipientSet.add(head);
      }

      await Promise.allSettled([
        ...Array.from(recipientSet).map((uid) =>
          sendNotificationInternal(
            uid,
            `تنبيه مؤشر KPI: ${rule.nameAr}`,
            `BI KPI Alert: ${rule.nameEn || rule.nameAr}`,
            `القيمة الحالية (${currentVal}) تجاوزت الحد المحدد (${rule.threshold}).`,
            `Current value (${currentVal}) breached threshold (${rule.threshold}).`,
            {
              type: "BI_KPI_ALERT",
              ruleId: ruleDoc.id,
              metricType: rule.metricType,
            },
          ),
        ),
        dispatchWebhookEventInternal("bi.alert_triggered", {
          ruleId: ruleDoc.id,
          nameAr: rule.nameAr,
          nameEn: rule.nameEn || rule.nameAr,
          metricType: rule.metricType,
          currentValue: currentVal,
          threshold: rule.threshold,
          departmentId: rule.departmentId || null,
          branchId: rule.branchId || null,
        }),
      ]);

      await ruleDoc.ref.update({
        lastTriggeredAt: nowIso,
        lastEvaluatedValue: currentVal,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      await ruleDoc.ref.update({
        lastEvaluatedValue: currentVal,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  return { evaluated, triggered, skippedCooldown };
}

/**
 * runBiAlertSweepNow — manual trigger callable for BI managers & Admins.
 */
export const runBiAlertSweepNow = onCallGen2(async (_data, context) => {
  checkBiManager(context);
  const summary = await evaluateBiAlertRulesInternal();
  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "BI_ALERT_MANUAL_SWEEP",
    entityType: "SYSTEM",
    entityId: "BI_ALERTS",
    details: summary,
  });
  return { success: true, ...summary };
});
