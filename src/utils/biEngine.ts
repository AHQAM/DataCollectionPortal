import {
  BiDataSource,
  BiGroupBy,
  BiMetricAggregation,
  Branch,
  Department,
  ProcedureDefinition,
  RecordItem,
  RequestField,
  RequestItem,
  User,
  WorkflowInstance,
} from "../types";
import { getXLSX } from "./excel";

export interface BiFilterState {
  dateRangeDays: number; // 0 = All time
  branchId: string; // "ALL" or branchId
  departmentId: string; // "ALL" or departmentId
  userId: string; // "ALL" or userId
}

export interface BiTrendPoint {
  dateKey: string;
  label: string;
  fieldCompleted: number;
  workflowSubmitted: number;
}

export interface BiComparisonItem {
  id: string;
  label: string;
  total: number;
  completed: number;
  percent: number;
}

export interface BiRepLeaderboardRow {
  userId: string;
  userName: string;
  branchName: string;
  assigned: number;
  completed: number;
  completionRate: number;
  workflowsSubmitted: number;
}

export interface BiPivotRow {
  groupKey: string;
  groupLabel: string;
  count: number;
  metricValue: number;
  sharePercent: number;
}

export interface BiPhotoAuditItem {
  id: string;
  url: string;
  recordId: string;
  requestId: string;
  campaignTitle: string;
  fieldLabel: string;
  targetName: string;
  branchId: string;
  branchName: string;
  regionNo: string;
  userName: string;
  capturedAt: string;
}

export function sanitizeSpreadsheetCell(value: unknown): string | number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function isWithinDateRange(
  isoDate: string | undefined | null,
  dateRangeDays: number,
  nowMs: number,
): boolean {
  if (dateRangeDays <= 0) return true;
  if (!isoDate) return false;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return false;
  return ts >= nowMs - dateRangeDays * 24 * 60 * 60 * 1000;
}

export function filterRecordsForBi(
  records: RecordItem[],
  users: User[],
  filters: BiFilterState,
  nowMs = Date.now(),
): RecordItem[] {
  const userDeptMap = new Map<string, string | null>();
  users.forEach((u) => userDeptMap.set(u.userId, u.departmentId || null));

  return records.filter((rec) => {
    if (filters.branchId !== "ALL" && rec.branchId !== filters.branchId) {
      return false;
    }
    if (filters.userId !== "ALL" && rec.assignedUserId !== filters.userId) {
      return false;
    }
    if (filters.departmentId !== "ALL") {
      const userDept = userDeptMap.get(rec.assignedUserId) || null;
      if (userDept !== filters.departmentId) return false;
    }
    const refDate =
      rec.submittedAt || rec.completedAt || rec.updatedAt || rec.createdAt;
    return isWithinDateRange(refDate, filters.dateRangeDays, nowMs);
  });
}

export function filterWorkflowsForBi(
  workflows: WorkflowInstance[],
  filters: BiFilterState,
  nowMs = Date.now(),
): WorkflowInstance[] {
  return workflows.filter((wf) => {
    if (filters.branchId !== "ALL" && wf.branchId !== filters.branchId) {
      return false;
    }
    if (
      filters.departmentId !== "ALL" &&
      wf.departmentId !== filters.departmentId &&
      wf.requesterDepartmentId !== filters.departmentId
    ) {
      return false;
    }
    if (filters.userId !== "ALL" && wf.requesterId !== filters.userId) {
      return false;
    }
    return isWithinDateRange(
      wf.submittedAt || wf.createdAt,
      filters.dateRangeDays,
      nowMs,
    );
  });
}

export function computeBiExecutiveKpis(
  records: RecordItem[],
  workflows: WorkflowInstance[],
  nowMs = Date.now(),
) {
  const totalRecords = records.length;
  const doneRecords = records.filter(
    (r) => r.recordStatus === "Completed" || r.recordStatus === "Submitted",
  ).length;
  const fieldCompletionPercent =
    totalRecords > 0 ? Math.round((doneRecords / totalRecords) * 100) : 0;

  const totalWorkflows = workflows.length;
  const approvedWorkflows = workflows.filter(
    (w) => w.status === "Approved",
  ).length;
  const pendingWorkflows = workflows.filter(
    (w) => w.status === "PendingApproval",
  ).length;
  const rejectedWorkflows = workflows.filter(
    (w) => w.status === "Rejected",
  ).length;
  const returnedWorkflows = workflows.filter(
    (w) => w.status === "ReturnedForEdit",
  ).length;

  const overdueWorkflows = workflows.filter((w) => {
    if (w.status !== "PendingApproval" || !w.slaDueAt) return false;
    const due = Date.parse(w.slaDueAt);
    return !Number.isNaN(due) && due < nowMs;
  }).length;

  const slaCompliancePercent =
    pendingWorkflows > 0
      ? Math.round(
          ((pendingWorkflows - overdueWorkflows) / pendingWorkflows) * 100,
        )
      : 100;

  let turnaroundSum = 0;
  let turnaroundCount = 0;
  workflows.forEach((w) => {
    if (!w.submittedAt || !w.completedAt) return;
    const start = Date.parse(w.submittedAt);
    const end = Date.parse(w.completedAt);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
      turnaroundSum += (end - start) / (60 * 60 * 1000);
      turnaroundCount += 1;
    }
  });
  const avgTurnaroundHours =
    turnaroundCount > 0
      ? Math.round((turnaroundSum / turnaroundCount) * 10) / 10
      : 0;

  const activeRepIds = new Set<string>();
  records.forEach((r) => {
    if (r.assignedUserId) activeRepIds.add(r.assignedUserId);
  });

  return {
    totalRecords,
    doneRecords,
    fieldCompletionPercent,
    totalWorkflows,
    approvedWorkflows,
    pendingWorkflows,
    rejectedWorkflows,
    returnedWorkflows,
    overdueWorkflows,
    slaCompliancePercent,
    avgTurnaroundHours,
    activeRepsCount: activeRepIds.size,
  };
}

export function buildDailyTrends(
  records: RecordItem[],
  workflows: WorkflowInstance[],
  days = 14,
  nowMs = Date.now(),
): BiTrendPoint[] {
  const bucketCount = Math.max(7, Math.min(days > 0 ? days : 14, 30));
  const map = new Map<string, BiTrendPoint>();

  for (let i = bucketCount - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    map.set(key, {
      dateKey: key,
      label: key.slice(5),
      fieldCompleted: 0,
      workflowSubmitted: 0,
    });
  }

  records.forEach((rec) => {
    if (rec.recordStatus !== "Completed" && rec.recordStatus !== "Submitted") {
      return;
    }
    const iso = rec.completedAt || rec.submittedAt || rec.updatedAt;
    if (!iso) return;
    const key = iso.slice(0, 10);
    const bucket = map.get(key);
    if (bucket) bucket.fieldCompleted += 1;
  });

  workflows.forEach((wf) => {
    const iso = wf.submittedAt || wf.createdAt;
    if (!iso) return;
    const key = iso.slice(0, 10);
    const bucket = map.get(key);
    if (bucket) bucket.workflowSubmitted += 1;
  });

  return Array.from(map.values());
}

export function buildBranchComparison(
  records: RecordItem[],
  branches: Branch[],
  lang: "ar" | "en",
): BiComparisonItem[] {
  const map = new Map<string, BiComparisonItem>();
  branches.forEach((b) => {
    map.set(b.branchId, {
      id: b.branchId,
      label: lang === "ar" ? b.branchNameAr : b.branchNameEn || b.branchNameAr,
      total: 0,
      completed: 0,
      percent: 0,
    });
  });

  records.forEach((rec) => {
    const id = rec.branchId || "OTHER";
    if (!map.has(id)) {
      map.set(id, {
        id,
        label: rec.branchName || id,
        total: 0,
        completed: 0,
        percent: 0,
      });
    }
    const row = map.get(id)!;
    row.total += 1;
    if (rec.recordStatus === "Completed" || rec.recordStatus === "Submitted") {
      row.completed += 1;
    }
  });

  return Array.from(map.values())
    .filter((r) => r.total > 0)
    .map((r) => ({
      ...r,
      percent: r.total > 0 ? Math.round((r.completed / r.total) * 100) : 0,
    }))
    .sort((a, b) => b.percent - a.percent || b.total - a.total);
}

export function buildDepartmentWorkflowComparison(
  workflows: WorkflowInstance[],
  departments: Department[],
  lang: "ar" | "en",
): BiComparisonItem[] {
  const deptMap = new Map<string, Department>();
  departments.forEach((d) => deptMap.set(d.departmentId, d));

  const counts = new Map<string, BiComparisonItem>();
  workflows.forEach((wf) => {
    const id = wf.departmentId || "COMPANY";
    if (!counts.has(id)) {
      const d = deptMap.get(id);
      counts.set(id, {
        id,
        label: d
          ? lang === "ar"
            ? d.nameAr
            : d.nameEn || d.nameAr
          : lang === "ar"
            ? "عام / الشركة"
            : "Company-Wide",
        total: 0,
        completed: 0,
        percent: 0,
      });
    }
    const row = counts.get(id)!;
    row.total += 1;
    if (wf.status === "Approved") row.completed += 1;
  });

  return Array.from(counts.values())
    .map((r) => ({
      ...r,
      percent: r.total > 0 ? Math.round((r.completed / r.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function buildRepLeaderboard(
  records: RecordItem[],
  workflows: WorkflowInstance[],
  users: User[],
  lang: "ar" | "en",
): BiRepLeaderboardRow[] {
  const userMap = new Map<string, User>();
  users.forEach((u) => userMap.set(u.userId, u));

  const map = new Map<string, BiRepLeaderboardRow>();
  const ensure = (uid: string, fallbackName: string, branchName: string) => {
    if (!map.has(uid)) {
      const u = userMap.get(uid);
      map.set(uid, {
        userId: uid,
        userName: u
          ? lang === "ar"
            ? u.userNameAr || u.username
            : u.userNameEn || u.userNameAr || u.username
          : fallbackName || uid,
        branchName:
          (lang === "ar" ? u?.branchNameAr : u?.branchNameEn) ||
          branchName ||
          "—",
        assigned: 0,
        completed: 0,
        completionRate: 0,
        workflowsSubmitted: 0,
      });
    }
    return map.get(uid)!;
  };

  records.forEach((rec) => {
    if (!rec.assignedUserId) return;
    const row = ensure(rec.assignedUserId, rec.userName, rec.branchName);
    row.assigned += 1;
    if (rec.recordStatus === "Completed" || rec.recordStatus === "Submitted") {
      row.completed += 1;
    }
  });

  workflows.forEach((wf) => {
    if (!wf.requesterId) return;
    const row = ensure(
      wf.requesterId,
      lang === "ar" ? wf.requesterNameAr : wf.requesterNameEn,
      "",
    );
    row.workflowsSubmitted += 1;
  });

  return Array.from(map.values())
    .map((r) => ({
      ...r,
      completionRate:
        r.assigned > 0 ? Math.round((r.completed / r.assigned) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.completed - a.completed ||
        b.workflowsSubmitted - a.workflowsSubmitted,
    )
    .slice(0, 15);
}

/**
 * Dynamic Field Pivot — works across ANY Field Campaign or Internal Procedure.
 * Supports count/sum/avg/min/max on numeric fields OR value-distribution pivot on categorical fields.
 */
export function computeDynamicPivot(params: {
  dataSource: BiDataSource;
  sourceId: string;
  groupBy: BiGroupBy;
  metricFieldKey: string;
  aggregation: BiMetricAggregation;
  records: RecordItem[];
  recordResponses: Record<string, Record<string, unknown>>;
  workflows: WorkflowInstance[];
  branches: Branch[];
  departments: Department[];
  users: User[];
  lang: "ar" | "en";
}): BiPivotRow[] {
  const {
    dataSource,
    sourceId,
    groupBy,
    metricFieldKey,
    aggregation,
    records,
    recordResponses,
    workflows,
    branches,
    departments,
    users,
    lang,
  } = params;

  const branchMap = new Map<string, string>();
  branches.forEach((b) =>
    branchMap.set(
      b.branchId,
      lang === "ar" ? b.branchNameAr : b.branchNameEn || b.branchNameAr,
    ),
  );
  const deptMap = new Map<string, string>();
  departments.forEach((d) =>
    deptMap.set(
      d.departmentId,
      lang === "ar" ? d.nameAr : d.nameEn || d.nameAr,
    ),
  );
  const userMap = new Map<string, User>();
  users.forEach((u) => userMap.set(u.userId, u));

  const buckets = new Map<
    string,
    { label: string; count: number; numericValues: number[] }
  >();

  const pushSample = (
    groupKey: string,
    groupLabel: string,
    rawFieldVal: unknown,
  ) => {
    if (!buckets.has(groupKey)) {
      buckets.set(groupKey, { label: groupLabel, count: 0, numericValues: [] });
    }
    const b = buckets.get(groupKey)!;
    b.count += 1;
    if (
      rawFieldVal !== undefined &&
      rawFieldVal !== null &&
      rawFieldVal !== ""
    ) {
      const n = Number(rawFieldVal);
      if (Number.isFinite(n)) b.numericValues.push(n);
    }
  };

  const resolveFieldValueDistribution =
    aggregation === "count" && Boolean(metricFieldKey);

  if (dataSource === "FIELD_CAMPAIGNS" || dataSource === "COMBINED") {
    const targetRecords = sourceId
      ? records.filter((r) => r.requestId === sourceId)
      : records;

    targetRecords.forEach((rec) => {
      const resp = recordResponses[rec.recordId] || rec.rawData || {};
      const fieldVal = metricFieldKey ? resp[metricFieldKey] : undefined;

      let gKey = "";
      let gLabel = "";

      if (resolveFieldValueDistribution) {
        const valStr =
          fieldVal === undefined || fieldVal === null || fieldVal === ""
            ? lang === "ar"
              ? "(فارغ)"
              : "(Empty)"
            : String(fieldVal);
        gKey = valStr;
        gLabel = valStr;
      } else if (groupBy === "branch") {
        gKey = rec.branchId || "OTHER";
        gLabel = branchMap.get(gKey) || rec.branchName || gKey;
      } else if (groupBy === "department") {
        const u = userMap.get(rec.assignedUserId);
        gKey = u?.departmentId || "UNASSIGNED";
        gLabel =
          deptMap.get(gKey) || (lang === "ar" ? "غير مصنف" : "Unassigned");
      } else if (groupBy === "region") {
        gKey = rec.assignedRegionNo || rec.regionNo || "N/A";
        gLabel = `#${gKey}`;
      } else if (groupBy === "status") {
        gKey = rec.recordStatus;
        gLabel = rec.recordStatus;
      } else if (groupBy === "user") {
        gKey = rec.assignedUserId || "UNASSIGNED";
        const u = userMap.get(gKey);
        gLabel = u
          ? lang === "ar"
            ? u.userNameAr || u.username
            : u.userNameEn || u.userNameAr || u.username
          : rec.userName || gKey;
      } else {
        const iso = rec.submittedAt || rec.updatedAt || rec.createdAt || "";
        gKey = iso ? iso.slice(0, 10) : "N/A";
        gLabel = gKey;
      }

      pushSample(gKey, gLabel, fieldVal);
    });
  }

  if (dataSource === "WORKFLOWS" || dataSource === "COMBINED") {
    const targetWorkflows = sourceId
      ? workflows.filter((w) => w.procedureId === sourceId)
      : workflows;

    targetWorkflows.forEach((wf) => {
      const fieldVal = metricFieldKey
        ? wf.formData?.[metricFieldKey]
        : undefined;
      let gKey = "";
      let gLabel = "";

      if (resolveFieldValueDistribution) {
        const valStr =
          fieldVal === undefined || fieldVal === null || fieldVal === ""
            ? lang === "ar"
              ? "(فارغ)"
              : "(Empty)"
            : String(fieldVal);
        gKey = valStr;
        gLabel = valStr;
      } else if (groupBy === "department") {
        gKey = wf.departmentId || "COMPANY";
        gLabel =
          deptMap.get(gKey) ||
          (lang === "ar" ? "عام / الشركة" : "Company-Wide");
      } else if (groupBy === "branch") {
        gKey = wf.branchId || "COMPANY";
        gLabel = branchMap.get(gKey) || (lang === "ar" ? "عام" : "General");
      } else if (groupBy === "status") {
        gKey = wf.status;
        gLabel = wf.status;
      } else if (groupBy === "user") {
        gKey = wf.requesterId;
        gLabel =
          lang === "ar"
            ? wf.requesterNameAr
            : wf.requesterNameEn || wf.requesterNameAr;
      } else if (groupBy === "region") {
        gKey = wf.procedureCode || wf.procedureId;
        gLabel = wf.procedureCode || wf.procedureId;
      } else {
        gKey = (wf.submittedAt || wf.createdAt || "").slice(0, 10) || "N/A";
        gLabel = gKey;
      }

      pushSample(gKey, gLabel, fieldVal);
    });
  }

  const rows: BiPivotRow[] = Array.from(buckets.entries()).map(
    ([groupKey, b]) => {
      let metricValue = b.count;
      const nums = b.numericValues;
      if (aggregation === "sum") {
        metricValue = Math.round(nums.reduce((a, c) => a + c, 0) * 100) / 100;
      } else if (aggregation === "avg") {
        metricValue =
          nums.length > 0
            ? Math.round(
                (nums.reduce((a, c) => a + c, 0) / nums.length) * 100,
              ) / 100
            : 0;
      } else if (aggregation === "min") {
        metricValue = nums.length > 0 ? Math.min(...nums) : 0;
      } else if (aggregation === "max") {
        metricValue = nums.length > 0 ? Math.max(...nums) : 0;
      }
      return {
        groupKey,
        groupLabel: b.label,
        count: b.count,
        metricValue,
        sharePercent: 0,
      };
    },
  );

  const totalMetric = rows.reduce(
    (sum, r) => sum + Math.max(0, r.metricValue),
    0,
  );
  return rows
    .map((r) => ({
      ...r,
      sharePercent:
        totalMetric > 0
          ? Math.round((Math.max(0, r.metricValue) / totalMetric) * 100)
          : 0,
    }))
    .sort((a, b) => b.metricValue - a.metricValue || b.count - a.count);
}

/**
 * Extracts merchandiser / field photos from responses for the Photo Audit Gallery.
 */
export function extractPhotoAuditItems(params: {
  records: RecordItem[];
  recordResponses: Record<string, Record<string, unknown>>;
  requests: RequestItem[];
  fields: RequestField[];
  lang: "ar" | "en";
}): BiPhotoAuditItem[] {
  const { records, recordResponses, requests, fields, lang } = params;
  const reqMap = new Map<string, RequestItem>();
  requests.forEach((r) => reqMap.set(r.requestId, r));

  const fieldByKey = new Map<string, RequestField>();
  fields.forEach((f) => {
    fieldByKey.set(`${f.requestId}:${f.fieldKey}`, f);
    fieldByKey.set(`${f.requestId}:${f.fieldId}`, f);
  });

  const isImageUrl = (v: unknown): v is string =>
    typeof v === "string" &&
    (v.startsWith("https://") ||
      v.startsWith("http://") ||
      v.startsWith("data:image/")) &&
    (/(firebasestorage|storage\.googleapis|\.(png|jpe?g|webp|gif))/i.test(v) ||
      v.startsWith("data:image/"));

  const items: BiPhotoAuditItem[] = [];

  records.forEach((rec) => {
    const resp = recordResponses[rec.recordId] || rec.rawData || {};
    const req = reqMap.get(rec.requestId);
    const campaignTitle = req
      ? lang === "ar"
        ? req.titleAr
        : req.titleEn || req.titleAr
      : rec.requestId;

    Object.entries(resp).forEach(([key, rawVal]) => {
      const fieldMeta = fieldByKey.get(`${rec.requestId}:${key}`);
      const isPhotoField =
        fieldMeta?.fieldType === "photo" ||
        fieldMeta?.fieldType === "multi_photo";

      const urls: string[] = [];
      if (isImageUrl(rawVal)) {
        urls.push(rawVal);
      } else if (Array.isArray(rawVal)) {
        rawVal.forEach((item) => {
          if (isImageUrl(item)) urls.push(item);
        });
      } else if (
        isPhotoField &&
        rawVal &&
        typeof rawVal === "object" &&
        "downloadUrl" in rawVal &&
        isImageUrl((rawVal as { downloadUrl?: unknown }).downloadUrl)
      ) {
        urls.push((rawVal as { downloadUrl: string }).downloadUrl);
      }

      urls.forEach((url, idx) => {
        items.push({
          id: `${rec.recordId}-${key}-${idx}`,
          url,
          recordId: rec.recordId,
          requestId: rec.requestId,
          campaignTitle,
          fieldLabel: fieldMeta
            ? lang === "ar"
              ? fieldMeta.fieldLabelAr
              : fieldMeta.fieldLabelEn || fieldMeta.fieldLabelAr
            : key,
          targetName: rec.targetName || rec.targetId || rec.recordId,
          branchId: rec.branchId,
          branchName: rec.branchName || rec.branchId,
          regionNo: rec.assignedRegionNo || rec.regionNo || "",
          userName: rec.userName || rec.assignedUserId,
          capturedAt: rec.submittedAt || rec.updatedAt || rec.createdAt || "",
        });
      });
    });
  });

  return items.sort(
    (a, b) => Date.parse(b.capturedAt || "0") - Date.parse(a.capturedAt || "0"),
  );
}

export function getAvailableFieldsForSource(params: {
  dataSource: BiDataSource;
  sourceId: string;
  fields: RequestField[];
  procedures: ProcedureDefinition[];
  lang: "ar" | "en";
}): Array<{ key: string; label: string; fieldType: string }> {
  const { dataSource, sourceId, fields, procedures, lang } = params;
  if (dataSource === "WORKFLOWS") {
    const proc = procedures.find((p) => p.procedureId === sourceId);
    if (!proc) return [];
    return proc.fields.map((f) => ({
      key: f.fieldKey,
      label: lang === "ar" ? f.labelAr : f.labelEn || f.labelAr,
      fieldType: f.fieldType,
    }));
  }
  const reqFields = sourceId
    ? fields.filter((f) => f.requestId === sourceId)
    : [];
  return reqFields
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((f) => ({
      key: f.fieldKey,
      label: lang === "ar" ? f.fieldLabelAr : f.fieldLabelEn || f.fieldLabelAr,
      fieldType: f.fieldType,
    }));
}

export async function exportBiRowsToExcel(
  rows: Array<Record<string, unknown>>,
  sheetName: string,
  fileName: string,
): Promise<void> {
  if (rows.length === 0) return;
  const XLSX = await getXLSX();
  const safeRows = rows.map((row) => {
    const clean: Record<string, string | number> = {};
    Object.entries(row).forEach(([k, v]) => {
      clean[k] = sanitizeSpreadsheetCell(v);
    });
    return clean;
  });
  const ws = XLSX.utils.json_to_sheet(safeRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(
    wb,
    fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`,
  );
}

export function exportBiRowsToCsv(
  rows: Array<Record<string, unknown>>,
  fileName: string,
): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCsv = (val: unknown) => {
    const safe = String(sanitizeSpreadsheetCell(val)).replace(/"/g, '""');
    return `"${safe}"`;
  };
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
