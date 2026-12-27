import { onSchedule } from "firebase-functions/v2/scheduler";
import { db } from "./config/db";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import { buildAndPersistAnalyticsSnapshot } from "./biManagement";

const VALID_DATASETS = [
  "FIELD_RECORDS",
  "WORKFLOW_INSTANCES",
  "ANALYTICS_SNAPSHOTS",
] as const;
const VALID_FORMATS = ["NDJSON", "CSV"] as const;

type BiDatasetType = (typeof VALID_DATASETS)[number];
type BiExportFormat = (typeof VALID_FORMATS)[number];

interface BigQueryFieldSchema {
  name: string;
  type: "STRING" | "INTEGER" | "FLOAT" | "BOOLEAN" | "TIMESTAMP";
  mode: "NULLABLE" | "REQUIRED";
}

const DATASET_SCHEMAS: Record<BiDatasetType, BigQueryFieldSchema[]> = {
  FIELD_RECORDS: [
    { name: "recordId", type: "STRING", mode: "REQUIRED" },
    { name: "requestId", type: "STRING", mode: "REQUIRED" },
    { name: "branchId", type: "STRING", mode: "NULLABLE" },
    { name: "branchName", type: "STRING", mode: "NULLABLE" },
    { name: "regionNo", type: "STRING", mode: "NULLABLE" },
    { name: "assignedUserId", type: "STRING", mode: "NULLABLE" },
    { name: "userName", type: "STRING", mode: "NULLABLE" },
    { name: "targetId", type: "STRING", mode: "NULLABLE" },
    { name: "targetName", type: "STRING", mode: "NULLABLE" },
    { name: "recordStatus", type: "STRING", mode: "NULLABLE" },
    { name: "completionPercent", type: "INTEGER", mode: "NULLABLE" },
    { name: "submittedAt", type: "TIMESTAMP", mode: "NULLABLE" },
    { name: "completedAt", type: "TIMESTAMP", mode: "NULLABLE" },
    { name: "rawDataJson", type: "STRING", mode: "NULLABLE" },
  ],
  WORKFLOW_INSTANCES: [
    { name: "instanceId", type: "STRING", mode: "REQUIRED" },
    { name: "referenceNo", type: "STRING", mode: "REQUIRED" },
    { name: "procedureId", type: "STRING", mode: "REQUIRED" },
    { name: "procedureCode", type: "STRING", mode: "NULLABLE" },
    { name: "procedureTitleEn", type: "STRING", mode: "NULLABLE" },
    { name: "departmentId", type: "STRING", mode: "NULLABLE" },
    { name: "branchId", type: "STRING", mode: "NULLABLE" },
    { name: "requesterId", type: "STRING", mode: "REQUIRED" },
    { name: "requesterNameEn", type: "STRING", mode: "NULLABLE" },
    { name: "status", type: "STRING", mode: "REQUIRED" },
    { name: "currentStepIndex", type: "INTEGER", mode: "NULLABLE" },
    { name: "escalationCount", type: "INTEGER", mode: "NULLABLE" },
    { name: "submittedAt", type: "TIMESTAMP", mode: "NULLABLE" },
    { name: "completedAt", type: "TIMESTAMP", mode: "NULLABLE" },
    { name: "slaDueAt", type: "TIMESTAMP", mode: "NULLABLE" },
    { name: "formDataJson", type: "STRING", mode: "NULLABLE" },
  ],
  ANALYTICS_SNAPSHOTS: [
    { name: "snapshotId", type: "STRING", mode: "REQUIRED" },
    { name: "dateKey", type: "STRING", mode: "REQUIRED" },
    { name: "generatedAt", type: "TIMESTAMP", mode: "REQUIRED" },
    { name: "activeCampaigns", type: "INTEGER", mode: "NULLABLE" },
    { name: "totalRecords", type: "INTEGER", mode: "NULLABLE" },
    { name: "completedRecords", type: "INTEGER", mode: "NULLABLE" },
    { name: "fieldCompletionPercent", type: "INTEGER", mode: "NULLABLE" },
    { name: "publishedProcedures", type: "INTEGER", mode: "NULLABLE" },
    { name: "totalWorkflows", type: "INTEGER", mode: "NULLABLE" },
    { name: "approvedWorkflows", type: "INTEGER", mode: "NULLABLE" },
    { name: "pendingWorkflows", type: "INTEGER", mode: "NULLABLE" },
    { name: "overdueWorkflows", type: "INTEGER", mode: "NULLABLE" },
    { name: "slaCompliancePercent", type: "INTEGER", mode: "NULLABLE" },
    { name: "avgTurnaroundHours", type: "FLOAT", mode: "NULLABLE" },
  ],
};

function sanitizeCsvValue(val: unknown): string {
  const raw = val === null || val === undefined ? "" : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsv(
  rows: Array<Record<string, unknown>>,
  columns: string[],
): string {
  const header = columns.map(sanitizeCsvValue).join(",");
  const body = rows.map((row) =>
    columns.map((col) => sanitizeCsvValue(row[col])).join(","),
  );
  return [header, ...body].join("\n");
}

function isWithinDays(iso: unknown, days: number, nowMs: number): boolean {
  if (days <= 0) return true;
  if (typeof iso !== "string" || !iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return ts >= nowMs - days * 24 * 60 * 60 * 1000;
}

/**
 * Scheduled Gen 2 Cloud Function: builds daily BigQuery-ready analytics snapshot every night at 02:00.
 */
export const rebuildAnalyticsSnapshotScheduled = onSchedule(
  {
    schedule: "every day 02:00",
    timeZone: "Asia/Riyadh",
    memory: "256MiB",
    timeoutSeconds: 180,
  },
  async () => {
    const res = await buildAndPersistAnalyticsSnapshot("SYSTEM_SCHEDULER");
    console.log("[BI Scheduler] Daily analytics snapshot created:", res);
  },
);

/**
 * exportBiDataset — exports normalized BigQuery-ready NDJSON or formula-safe Power BI / Looker CSV
 * together with the matching BigQuery Table Schema JSON.
 */
export const exportBiDataset = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const token = context.auth.token;
  const isAdmin = token.role === USER_ROLES.ADMIN;
  const isSupervisor = token.role === USER_ROLES.SUPERVISOR;
  const hasBiAccess = isAdmin || isSupervisor || token.canViewBi === true;
  if (!hasBiAccess) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية تصدير بيانات ذكاء الأعمال مطلوبة. | BI export permission required.",
    );
  }

  const { dataset, format, dateRangeDays, departmentId, branchId } = data || {};
  if (
    typeof dataset !== "string" ||
    !(VALID_DATASETS as readonly string[]).includes(dataset)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "dataset must be FIELD_RECORDS, WORKFLOW_INSTANCES, or ANALYTICS_SNAPSHOTS.",
    );
  }
  const cleanDataset = dataset as BiDatasetType;
  const cleanFormat: BiExportFormat =
    typeof format === "string" &&
    (VALID_FORMATS as readonly string[]).includes(format)
      ? (format as BiExportFormat)
      : "NDJSON";

  const cleanDays =
    typeof dateRangeDays === "number" &&
    Number.isFinite(dateRangeDays) &&
    dateRangeDays >= 0
      ? Math.round(dateRangeDays)
      : 30;

  const canCrossDept = isAdmin || token.canViewAllDepartments === true;
  const effectiveBranchId =
    !canCrossDept && isSupervisor
      ? String(token.branchId || "")
      : typeof branchId === "string" && branchId.trim() && branchId !== "ALL"
        ? branchId.trim()
        : null;
  const effectiveDeptId =
    !canCrossDept && token.departmentId
      ? String(token.departmentId)
      : typeof departmentId === "string" &&
          departmentId.trim() &&
          departmentId !== "ALL"
        ? departmentId.trim()
        : null;

  const nowMs = Date.now();
  const normalizedRows: Array<Record<string, unknown>> = [];

  if (cleanDataset === "FIELD_RECORDS") {
    const snap = await db.collection("records").limit(2500).get();
    for (const d of snap.docs) {
      const r = d.data();
      if (effectiveBranchId && r.branchId !== effectiveBranchId) continue;
      const refIso =
        r.submittedAt || r.completedAt || r.updatedAt || r.createdAt;
      if (!isWithinDays(refIso, cleanDays, nowMs)) continue;
      normalizedRows.push({
        recordId: String(r.recordId || d.id),
        requestId: String(r.requestId || ""),
        branchId: r.branchId ? String(r.branchId) : null,
        branchName: r.branchName ? String(r.branchName) : null,
        regionNo: r.assignedRegionNo || r.regionNo || null,
        assignedUserId: r.assignedUserId ? String(r.assignedUserId) : null,
        userName: r.userName ? String(r.userName) : null,
        targetId: r.targetId ? String(r.targetId) : null,
        targetName: r.targetName ? String(r.targetName) : null,
        recordStatus: String(r.recordStatus || "Pending"),
        completionPercent:
          typeof r.completionPercent === "number" ? r.completionPercent : 0,
        submittedAt: typeof r.submittedAt === "string" ? r.submittedAt : null,
        completedAt: typeof r.completedAt === "string" ? r.completedAt : null,
        rawDataJson: JSON.stringify(r.rawData || {}),
      });
    }
  } else if (cleanDataset === "WORKFLOW_INSTANCES") {
    const snap = await db.collection("workflowInstances").limit(2500).get();
    for (const d of snap.docs) {
      const w = d.data();
      if (effectiveBranchId && w.branchId !== effectiveBranchId) continue;
      if (
        effectiveDeptId &&
        w.departmentId !== effectiveDeptId &&
        w.requesterDepartmentId !== effectiveDeptId
      ) {
        continue;
      }
      if (!isWithinDays(w.submittedAt || w.createdAt, cleanDays, nowMs)) {
        continue;
      }
      normalizedRows.push({
        instanceId: String(w.instanceId || d.id),
        referenceNo: String(w.referenceNo || d.id),
        procedureId: String(w.procedureId || ""),
        procedureCode: w.procedureCode ? String(w.procedureCode) : null,
        procedureTitleEn: String(
          w.procedureTitleEn || w.procedureTitleAr || "",
        ),
        departmentId: w.departmentId ? String(w.departmentId) : null,
        branchId: w.branchId ? String(w.branchId) : null,
        requesterId: String(w.requesterId || ""),
        requesterNameEn: String(w.requesterNameEn || w.requesterNameAr || ""),
        status: String(w.status || "PendingApproval"),
        currentStepIndex:
          typeof w.currentStepIndex === "number" ? w.currentStepIndex : 0,
        escalationCount:
          typeof w.escalationCount === "number" ? w.escalationCount : 0,
        submittedAt: typeof w.submittedAt === "string" ? w.submittedAt : null,
        completedAt: typeof w.completedAt === "string" ? w.completedAt : null,
        slaDueAt: typeof w.slaDueAt === "string" ? w.slaDueAt : null,
        formDataJson: JSON.stringify(w.formData || {}),
      });
    }
  } else {
    const snap = await db.collection("analyticsSnapshots").limit(400).get();
    for (const d of snap.docs) {
      if (d.id === "latest") continue;
      const s = d.data();
      if (!isWithinDays(s.generatedAt, cleanDays, nowMs)) continue;
      const fm = (s.fieldMetrics || {}) as Record<string, unknown>;
      const wm = (s.workflowMetrics || {}) as Record<string, unknown>;
      normalizedRows.push({
        snapshotId: String(s.snapshotId || d.id),
        dateKey: String(s.dateKey || d.id),
        generatedAt: String(s.generatedAt || ""),
        activeCampaigns: Number(fm.activeCampaigns || 0),
        totalRecords: Number(fm.totalRecords || 0),
        completedRecords: Number(fm.completedRecords || 0),
        fieldCompletionPercent: Number(fm.completionPercent || 0),
        publishedProcedures: Number(wm.publishedProcedures || 0),
        totalWorkflows: Number(wm.totalWorkflows || 0),
        approvedWorkflows: Number(wm.approvedWorkflows || 0),
        pendingWorkflows: Number(wm.pendingWorkflows || 0),
        overdueWorkflows: Number(wm.overdueWorkflows || 0),
        slaCompliancePercent: Number(wm.slaCompliancePercent || 100),
        avgTurnaroundHours: Number(wm.avgTurnaroundHours || 0),
      });
    }
  }

  const schema = DATASET_SCHEMAS[cleanDataset];
  const columns = schema.map((f) => f.name);
  const content =
    cleanFormat === "NDJSON"
      ? normalizedRows.map((r) => JSON.stringify(r)).join("\n")
      : toCsv(normalizedRows, columns);

  const dateTag = new Date().toISOString().slice(0, 10);
  const ext = cleanFormat === "NDJSON" ? "ndjson" : "csv";
  const fileName = `${cleanDataset.toLowerCase()}_${dateTag}.${ext}`;
  const mimeType =
    cleanFormat === "NDJSON"
      ? "application/x-ndjson;charset=utf-8"
      : "text/csv;charset=utf-8";

  await logAuditSafe({
    userId: context.auth.uid,
    userRole: token.role || "SUPERVISOR",
    action: "BI_DATASET_EXPORTED",
    entityType: "BI_CONNECTOR",
    entityId: cleanDataset,
    details: { format: cleanFormat, rowCount: normalizedRows.length },
  });

  return {
    success: true,
    dataset: cleanDataset,
    format: cleanFormat,
    fileName,
    mimeType,
    rowCount: normalizedRows.length,
    content,
    bigQuerySchema: schema,
  };
});
