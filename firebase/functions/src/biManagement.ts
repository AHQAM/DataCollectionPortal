import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";

const VALID_DATA_SOURCES = [
  "FIELD_CAMPAIGNS",
  "WORKFLOWS",
  "COMBINED",
] as const;
const VALID_CHART_TYPES = ["BAR", "TREND", "DONUT", "PIVOT"] as const;
const VALID_GROUP_BY = [
  "branch",
  "department",
  "region",
  "status",
  "user",
  "date",
] as const;
const VALID_AGGREGATIONS = ["count", "sum", "avg", "min", "max"] as const;
const VALID_VISIBILITIES = ["PRIVATE", "DEPARTMENT", "COMPANY"] as const;

type BiDataSource = (typeof VALID_DATA_SOURCES)[number];
type BiChartType = (typeof VALID_CHART_TYPES)[number];
type BiGroupBy = (typeof VALID_GROUP_BY)[number];
type BiAggregation = (typeof VALID_AGGREGATIONS)[number];
type BiVisibility = (typeof VALID_VISIBILITIES)[number];

function checkBiAccess(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }
  const token = context.auth.token;
  const allowed =
    token.role === USER_ROLES.ADMIN ||
    token.role === USER_ROLES.SUPERVISOR ||
    token.canViewBi === true;
  if (!allowed) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية الوصول لتقارير ذكاء الأعمال مطلوبة. | BI analytics permission required.",
    );
  }
}

function normalizeOptionalId(raw: unknown, maxLen = 64): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

/**
 * saveBiReport — creates or updates a configurable saved BI report definition.
 */
export const saveBiReport = onCallGen2(async (data, context) => {
  checkBiAccess(context);

  const {
    reportId,
    titleAr,
    titleEn,
    descriptionAr,
    descriptionEn,
    dataSource,
    chartType,
    sourceId,
    groupBy,
    metricFieldKey,
    metricAggregation,
    dateRangeDays,
    departmentId,
    branchId,
    visibility,
  } = data || {};

  if (typeof titleAr !== "string" || !titleAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "عنوان التقرير بالعربية مطلوب. | Arabic report title is required.",
    );
  }

  const cleanSource: BiDataSource = (
    VALID_DATA_SOURCES as readonly string[]
  ).includes(dataSource)
    ? (dataSource as BiDataSource)
    : "FIELD_CAMPAIGNS";

  const cleanChart: BiChartType = (
    VALID_CHART_TYPES as readonly string[]
  ).includes(chartType)
    ? (chartType as BiChartType)
    : "BAR";

  const cleanGroupBy: BiGroupBy = (
    VALID_GROUP_BY as readonly string[]
  ).includes(groupBy)
    ? (groupBy as BiGroupBy)
    : "branch";

  const cleanAgg: BiAggregation = (
    VALID_AGGREGATIONS as readonly string[]
  ).includes(metricAggregation)
    ? (metricAggregation as BiAggregation)
    : "count";

  const isAdmin = context.auth!.token.role === USER_ROLES.ADMIN;
  const rawVis: BiVisibility = (
    VALID_VISIBILITIES as readonly string[]
  ).includes(visibility)
    ? (visibility as BiVisibility)
    : "PRIVATE";

  // Non-admins without canViewAllDepartments cannot publish COMPANY-wide reports
  const cleanVis: BiVisibility =
    rawVis === "COMPANY" &&
    !isAdmin &&
    context.auth!.token.canViewAllDepartments !== true
      ? "DEPARTMENT"
      : rawVis;

  const cleanDays =
    typeof dateRangeDays === "number" &&
    Number.isFinite(dateRangeDays) &&
    dateRangeDays >= 0 &&
    dateRangeDays <= 3650
      ? Math.round(dateRangeDays)
      : 30;

  const cleanDeptId =
    normalizeOptionalId(departmentId) ||
    (typeof context.auth!.token.departmentId === "string"
      ? context.auth!.token.departmentId
      : null);
  const cleanBranchId = normalizeOptionalId(branchId);

  const uid = context.auth!.uid;
  const isUpdate = typeof reportId === "string" && reportId.trim().length > 0;
  const targetId = isUpdate
    ? reportId.trim().slice(0, 64)
    : `BIR-${uuidv4().substring(0, 10).toUpperCase()}`;

  const ref = db.collection("savedReports").doc(targetId);

  if (isUpdate) {
    const existing = await ref.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "Saved report not found.");
    }
    const prev = existing.data()!;
    if (!isAdmin && prev.createdBy !== uid) {
      throw new HttpsError(
        "permission-denied",
        "فقط منشئ التقرير أو مدير النظام يمكنه تعديله. | Only the report creator or admin can edit it.",
      );
    }
    await ref.update({
      titleAr: titleAr.trim().slice(0, 160),
      titleEn:
        typeof titleEn === "string" && titleEn.trim()
          ? titleEn.trim().slice(0, 160)
          : titleAr.trim().slice(0, 160),
      descriptionAr:
        typeof descriptionAr === "string"
          ? descriptionAr.trim().slice(0, 500)
          : "",
      descriptionEn:
        typeof descriptionEn === "string"
          ? descriptionEn.trim().slice(0, 500)
          : "",
      dataSource: cleanSource,
      chartType: cleanChart,
      sourceId: normalizeOptionalId(sourceId, 128),
      groupBy: cleanGroupBy,
      metricFieldKey: normalizeOptionalId(metricFieldKey, 128),
      metricAggregation: cleanAgg,
      dateRangeDays: cleanDays,
      departmentId: cleanDeptId,
      branchId: cleanBranchId,
      visibility: cleanVis,
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    const nowIso = new Date().toISOString();
    await ref.set({
      reportId: targetId,
      titleAr: titleAr.trim().slice(0, 160),
      titleEn:
        typeof titleEn === "string" && titleEn.trim()
          ? titleEn.trim().slice(0, 160)
          : titleAr.trim().slice(0, 160),
      descriptionAr:
        typeof descriptionAr === "string"
          ? descriptionAr.trim().slice(0, 500)
          : "",
      descriptionEn:
        typeof descriptionEn === "string"
          ? descriptionEn.trim().slice(0, 500)
          : "",
      dataSource: cleanSource,
      chartType: cleanChart,
      sourceId: normalizeOptionalId(sourceId, 128),
      groupBy: cleanGroupBy,
      metricFieldKey: normalizeOptionalId(metricFieldKey, 128),
      metricAggregation: cleanAgg,
      dateRangeDays: cleanDays,
      departmentId: cleanDeptId,
      branchId: cleanBranchId,
      visibility: cleanVis,
      createdBy: uid,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await logAuditSafe({
    userId: uid,
    userRole: context.auth!.token.role || "SUPERVISOR",
    action: isUpdate ? "BI_REPORT_UPDATED" : "BI_REPORT_CREATED",
    entityType: "BI_REPORT",
    entityId: targetId,
    details: {
      dataSource: cleanSource,
      groupBy: cleanGroupBy,
      visibility: cleanVis,
    },
  });

  return { success: true, reportId: targetId };
});

/**
 * deleteBiReport — deletes a saved BI report (creator or ADMIN).
 */
export const deleteBiReport = onCallGen2(async (data, context) => {
  checkBiAccess(context);
  const { reportId } = data || {};
  if (typeof reportId !== "string" || !reportId.trim()) {
    throw new HttpsError("invalid-argument", "reportId is required.");
  }

  const ref = db.collection("savedReports").doc(reportId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Saved report not found.");
  }

  const isAdmin = context.auth!.token.role === USER_ROLES.ADMIN;
  if (!isAdmin && snap.data()?.createdBy !== context.auth!.uid) {
    throw new HttpsError(
      "permission-denied",
      "فقط منشئ التقرير أو مدير النظام يمكنه حذفه. | Only the report creator or admin can delete it.",
    );
  }

  await ref.delete();

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "SUPERVISOR",
    action: "BI_REPORT_DELETED",
    entityType: "BI_REPORT",
    entityId: ref.id,
  });

  return { success: true };
});

/**
 * Shared snapshot builder used by both the Admin manual trigger and nightly Cloud Scheduler.
 */
export async function buildAndPersistAnalyticsSnapshot(generatedBy: string) {
  const [recordsSnap, workflowsSnap, proceduresSnap, requestsSnap] =
    await Promise.all([
      db.collection("records").limit(5000).get(),
      db.collection("workflowInstances").limit(5000).get(),
      db.collection("procedures").limit(500).get(),
      db.collection("requests").limit(500).get(),
    ]);

  let totalRecords = 0;
  let completedRecords = 0;
  let submittedRecords = 0;
  let pendingRecords = 0;
  const byBranch: Record<
    string,
    { branchId: string; total: number; completed: number }
  > = {};

  recordsSnap.docs.forEach((d) => {
    const rec = d.data();
    totalRecords += 1;
    const status = String(rec.recordStatus || "Pending");
    const isDone = status === "Completed" || status === "Submitted";
    if (status === "Completed") completedRecords += 1;
    else if (status === "Submitted") submittedRecords += 1;
    else pendingRecords += 1;

    const bId = String(rec.branchId || "UNASSIGNED");
    if (!byBranch[bId]) {
      byBranch[bId] = { branchId: bId, total: 0, completed: 0 };
    }
    byBranch[bId].total += 1;
    if (isDone) byBranch[bId].completed += 1;
  });

  let totalWorkflows = 0;
  let approvedWorkflows = 0;
  let pendingWorkflows = 0;
  let rejectedWorkflows = 0;
  let returnedWorkflows = 0;
  let overdueWorkflows = 0;
  let turnaroundHoursSum = 0;
  let turnaroundCount = 0;
  const byDepartment: Record<
    string,
    { departmentId: string; total: number; approved: number; pending: number }
  > = {};

  const nowMs = Date.now();
  workflowsSnap.docs.forEach((d) => {
    const wf = d.data();
    totalWorkflows += 1;
    const st = String(wf.status || "PendingApproval");
    if (st === "Approved") approvedWorkflows += 1;
    else if (st === "PendingApproval") pendingWorkflows += 1;
    else if (st === "Rejected") rejectedWorkflows += 1;
    else if (st === "ReturnedForEdit") returnedWorkflows += 1;

    if (st === "PendingApproval" && typeof wf.slaDueAt === "string") {
      const due = Date.parse(wf.slaDueAt);
      if (!Number.isNaN(due) && due < nowMs) {
        overdueWorkflows += 1;
      }
    }

    if (
      typeof wf.submittedAt === "string" &&
      typeof wf.completedAt === "string"
    ) {
      const start = Date.parse(wf.submittedAt);
      const end = Date.parse(wf.completedAt);
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        turnaroundHoursSum += (end - start) / (60 * 60 * 1000);
        turnaroundCount += 1;
      }
    }

    const deptId = String(wf.departmentId || "COMPANY");
    if (!byDepartment[deptId]) {
      byDepartment[deptId] = {
        departmentId: deptId,
        total: 0,
        approved: 0,
        pending: 0,
      };
    }
    byDepartment[deptId].total += 1;
    if (st === "Approved") byDepartment[deptId].approved += 1;
    if (st === "PendingApproval") byDepartment[deptId].pending += 1;
  });

  const fieldCompletionPercent =
    totalRecords > 0
      ? Math.round(((completedRecords + submittedRecords) / totalRecords) * 100)
      : 0;
  const slaCompliancePercent =
    pendingWorkflows > 0
      ? Math.round(
          ((pendingWorkflows - overdueWorkflows) / pendingWorkflows) * 100,
        )
      : 100;
  const avgTurnaroundHours =
    turnaroundCount > 0
      ? Math.round((turnaroundHoursSum / turnaroundCount) * 10) / 10
      : 0;

  const generatedAt = new Date().toISOString();
  const dateKey = generatedAt.slice(0, 10);

  const snapshotPayload = {
    snapshotId: "latest",
    dateKey,
    generatedAt,
    generatedBy,
    fieldMetrics: {
      activeCampaigns: requestsSnap.docs.filter(
        (r) => r.data().status === "Published",
      ).length,
      totalRecords,
      completedRecords,
      submittedRecords,
      pendingRecords,
      completionPercent: fieldCompletionPercent,
    },
    workflowMetrics: {
      publishedProcedures: proceduresSnap.docs.filter(
        (p) => p.data().status === "Published",
      ).length,
      totalWorkflows,
      approvedWorkflows,
      pendingWorkflows,
      rejectedWorkflows,
      returnedWorkflows,
      overdueWorkflows,
      slaCompliancePercent,
      avgTurnaroundHours,
    },
    byBranch: Object.values(byBranch),
    byDepartment: Object.values(byDepartment),
    updatedAt: FieldValue.serverTimestamp(),
  };

  await Promise.all([
    db.collection("analyticsSnapshots").doc("latest").set(snapshotPayload),
    db
      .collection("analyticsSnapshots")
      .doc(`daily_${dateKey}`)
      .set({ ...snapshotPayload, snapshotId: `daily_${dateKey}` }),
  ]);

  return {
    dateKey,
    generatedAt,
    totalRecords,
    totalWorkflows,
    fieldCompletionPercent,
    slaCompliancePercent,
    avgTurnaroundHours,
  };
}

/**
 * rebuildAnalyticsSnapshot — builds a pre-aggregated, BigQuery-ready analytics snapshot
 * across field campaigns (records/responses) and internal procedures (workflowInstances).
 */
export const rebuildAnalyticsSnapshot = onCallGen2(async (_data, context) => {
  checkBiAccess(context);
  const token = context.auth!.token;
  const isAdmin = token.role === USER_ROLES.ADMIN;
  if (!isAdmin && token.canViewAllDepartments !== true) {
    throw new HttpsError(
      "permission-denied",
      "تحديث اللقطة التحليلية الشاملة يتطلب صلاحية الإدارة أو عرض جميع الأقسام. | Rebuilding company-wide analytics snapshots requires Admin or cross-department BI permission.",
    );
  }

  const res = await buildAndPersistAnalyticsSnapshot(context.auth!.uid);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: token.role || "ADMIN",
    action: "ANALYTICS_SNAPSHOT_REBUILT",
    entityType: "BI_SNAPSHOT",
    entityId: `daily_${res.dateKey}`,
    details: {
      totalRecords: res.totalRecords,
      totalWorkflows: res.totalWorkflows,
    },
  });

  return {
    success: true,
    snapshotId: "latest",
    generatedAt: res.generatedAt,
    fieldCompletionPercent: res.fieldCompletionPercent,
    slaCompliancePercent: res.slaCompliancePercent,
    avgTurnaroundHours: res.avgTurnaroundHours,
  };
});
