import React, { useMemo, useState } from "react";
import {
  BarChart3,
  RefreshCw,
  Table2,
  Camera,
  Bookmark,
  FileSpreadsheet,
  Download,
  TrendingUp,
  Database,
  Store,
  BellRing,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { BiReportVisibility, SavedBiReport } from "../../types";
import { resolveEffectivePermissions } from "../../utils/orgPermissions";
import {
  BiFilterState,
  buildBranchComparison,
  buildDailyTrends,
  buildDepartmentWorkflowComparison,
  buildRepLeaderboard,
  computeBiExecutiveKpis,
  exportBiRowsToCsv,
  exportBiRowsToExcel,
  extractPhotoAuditItems,
  filterRecordsForBi,
  filterWorkflowsForBi,
} from "../../utils/biEngine";
import { BiKpiStrip } from "./bi/BiKpiStrip";
import { BiCharts } from "./bi/BiCharts";
import { BiDynamicPivotTab, PivotConfigState } from "./bi/BiDynamicPivotTab";
import { BiPhotoAuditTab } from "./bi/BiPhotoAuditTab";
import { BiSavedReportsTab } from "./bi/BiSavedReportsTab";
import { SaveBiReportModal } from "./bi/SaveBiReportModal";
import { BiConnectorTab } from "./bi/BiConnectorTab";
import { BiAlertsTab } from "./bi/BiAlertsTab";
import { BiStoreScorecardTab } from "./bi/BiStoreScorecardTab";
import { BiDrillDownContext, BiDrillDownDrawer } from "./bi/BiDrillDownDrawer";

type BiActiveTab =
  | "overview"
  | "scorecard"
  | "pivot"
  | "photos"
  | "alerts"
  | "saved"
  | "connector";

export const AdminBiHub: React.FC = () => {
  const {
    lang,
    currentUser,
    roles,
    users,
    branches,
    departments,
    requests,
    fields,
    records,
    recordResponses,
    procedures,
    workflowInstances,
    savedReports,
    biAlertRules,
    analyticsSnapshot,
    saveBiReport,
    deleteBiReport,
    rebuildAnalyticsSnapshot,
    exportBiDataset,
    sendExecutiveBiDigestNow,
    saveBiAlertRule,
    deleteBiAlertRule,
    runBiAlertSweepNow,
  } = useApp();

  const isAr = lang === "ar";
  const effectivePerms = useMemo(
    () => resolveEffectivePermissions(currentUser, roles),
    [currentUser, roles],
  );
  const isAdmin = currentUser?.role === "ADMIN";
  const canRebuildSnapshot = isAdmin || effectivePerms.canViewAllDepartments;

  const [activeTab, setActiveTab] = useState<BiActiveTab>("overview");
  const [filters, setFilters] = useState<BiFilterState>({
    dateRangeDays: 30,
    branchId: "ALL",
    departmentId: "ALL",
    userId: "ALL",
  });
  const [pivotConfig, setPivotConfig] = useState<PivotConfigState>({
    dataSource: "FIELD_CAMPAIGNS",
    sourceId: "",
    groupBy: "branch",
    metricFieldKey: "",
    aggregation: "count",
  });

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [drillDown, setDrillDown] = useState<BiDrillDownContext | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const filteredRecords = useMemo(
    () => filterRecordsForBi(records, users, filters),
    [records, users, filters],
  );

  const filteredWorkflows = useMemo(
    () => filterWorkflowsForBi(workflowInstances, filters),
    [workflowInstances, filters],
  );

  const kpis = useMemo(
    () => computeBiExecutiveKpis(filteredRecords, filteredWorkflows),
    [filteredRecords, filteredWorkflows],
  );

  const dailyTrends = useMemo(
    () =>
      buildDailyTrends(
        filteredRecords,
        filteredWorkflows,
        filters.dateRangeDays || 14,
      ),
    [filteredRecords, filteredWorkflows, filters.dateRangeDays],
  );

  const branchComparison = useMemo(
    () => buildBranchComparison(filteredRecords, branches, lang),
    [filteredRecords, branches, lang],
  );

  const departmentComparison = useMemo(
    () =>
      buildDepartmentWorkflowComparison(filteredWorkflows, departments, lang),
    [filteredWorkflows, departments, lang],
  );

  const leaderboard = useMemo(
    () => buildRepLeaderboard(filteredRecords, filteredWorkflows, users, lang),
    [filteredRecords, filteredWorkflows, users, lang],
  );

  const photoItems = useMemo(
    () =>
      extractPhotoAuditItems({
        records: filteredRecords,
        recordResponses,
        requests,
        fields,
        lang,
      }),
    [filteredRecords, recordResponses, requests, fields, lang],
  );

  const handleRebuildSnapshot = async () => {
    setRebuilding(true);
    setFeedback(null);
    try {
      const res = await rebuildAnalyticsSnapshot();
      setFeedback({
        type: res.success ? "success" : "error",
        text: res.success
          ? isAr
            ? "تم تحديث اللقطة التحليلية بنجاح."
            : "Analytics snapshot rebuilt successfully."
          : res.message || "Failed to rebuild snapshot.",
      });
    } finally {
      setRebuilding(false);
    }
  };

  const handleSaveReport = async (meta: {
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    visibility: BiReportVisibility;
  }) => {
    const res = await saveBiReport({
      titleAr: meta.titleAr,
      titleEn: meta.titleEn,
      descriptionAr: meta.descriptionAr,
      dataSource: pivotConfig.dataSource,
      chartType: "PIVOT",
      sourceId: pivotConfig.sourceId || null,
      groupBy: pivotConfig.groupBy,
      metricFieldKey: pivotConfig.metricFieldKey || null,
      metricAggregation: pivotConfig.aggregation,
      dateRangeDays: filters.dateRangeDays,
      departmentId:
        filters.departmentId !== "ALL"
          ? filters.departmentId
          : currentUser?.departmentId || null,
      branchId: filters.branchId !== "ALL" ? filters.branchId : null,
      visibility: meta.visibility,
    });
    if (res.success) {
      setSaveModalOpen(false);
      setFeedback({
        type: "success",
        text: isAr
          ? "تم حفظ التقرير في مكتبة التقارير."
          : "Report saved to BI library.",
      });
    } else {
      setFeedback({
        type: "error",
        text: res.message || "Failed to save report.",
      });
    }
  };

  const handleLoadSavedReport = (report: SavedBiReport) => {
    setFilters((prev) => ({
      ...prev,
      dateRangeDays: report.dateRangeDays,
      branchId: report.branchId || "ALL",
      departmentId: report.departmentId || "ALL",
    }));
    setPivotConfig({
      dataSource: report.dataSource,
      sourceId: report.sourceId || "",
      groupBy: report.groupBy,
      metricFieldKey: report.metricFieldKey || "",
      aggregation: report.metricAggregation,
    });
    setActiveTab("pivot");
  };

  const handleDeleteSavedReport = async (reportId: string) => {
    const res = await deleteBiReport(reportId);
    setFeedback({
      type: res.success ? "success" : "error",
      text: res.success
        ? isAr
          ? "تم حذف التقرير المحفوظ."
          : "Saved report deleted."
        : res.message || "Delete failed.",
    });
  };

  const buildExecutiveExportRows = () =>
    leaderboard.map((row) => ({
      [isAr ? "الموظف / المندوب" : "Employee / Rep"]: row.userName,
      [isAr ? "الفرع" : "Branch"]: row.branchName,
      [isAr ? "المسند" : "Assigned"]: row.assigned,
      [isAr ? "المنجز" : "Completed"]: row.completed,
      [isAr ? "نسبة الإنجاز %" : "Completion %"]: row.completionRate,
      [isAr ? "طلبات الإجراءات" : "Workflow Requests"]: row.workflowsSubmitted,
    }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-purple-800" />
            <span>
              {isAr
                ? "مركز ذكاء الأعمال وتقارير الميرشندايزر (BI)"
                : "Merchandising, Sales & Operations BI Hub"}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "مؤشرات الأداء اللحظية، التحليل المحوري للحقول الديناميكية، معرض التدقيق المصور، والتقارير القابلة للحفظ والتصدير."
              : "Live KPIs, dynamic field pivoting across campaigns & procedures, field photo audit gallery, and reusable BI reports."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRebuildSnapshot && (
            <button
              type="button"
              disabled={rebuilding}
              onClick={handleRebuildSnapshot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-extrabold text-purple-900 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${rebuilding ? "animate-spin" : ""}`}
              />
              <span>
                {isAr ? "تحديث اللقطة التحليلية" : "Refresh Snapshot"}
              </span>
            </button>
          )}

          {effectivePerms.canExportReports && (
            <>
              <button
                type="button"
                disabled={leaderboard.length === 0}
                onClick={() =>
                  void exportBiRowsToExcel(
                    buildExecutiveExportRows(),
                    "BI_Summary",
                    `bi_summary_${new Date().toISOString().slice(0, 10)}.xlsx`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                disabled={leaderboard.length === 0}
                onClick={() =>
                  exportBiRowsToCsv(
                    buildExecutiveExportRows(),
                    `bi_summary_${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Snapshot metadata banner */}
      {analyticsSnapshot && (
        <div className="text-[11px] font-bold text-slate-500 bg-white border border-slate-200 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <span>
            {isAr
              ? "آخر لقطة تحليلية محفوظة:"
              : "Latest stored analytics snapshot:"}{" "}
            <strong className="text-purple-900">
              {new Date(analyticsSnapshot.generatedAt).toLocaleString(
                isAr ? "ar-SA" : "en-US",
              )}
            </strong>
          </span>
          <span>
            {isAr
              ? `الإنجاز الكلي: ${analyticsSnapshot.fieldMetrics.completionPercent}% • التزام SLA: ${analyticsSnapshot.workflowMetrics.slaCompliancePercent}%`
              : `Overall Completion: ${analyticsSnapshot.fieldMetrics.completionPercent}% • SLA Compliance: ${analyticsSnapshot.workflowMetrics.slaCompliancePercent}%`}
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline cursor-pointer"
          >
            {isAr ? "إغلاق" : "Dismiss"}
          </button>
        </div>
      )}

      {/* Global Cross-Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div>
          <label
            htmlFor="bi-filter-days"
            className="block font-bold text-slate-500 mb-1"
          >
            {isAr ? "النطاق الزمني" : "Date Window"}
          </label>
          <select
            id="bi-filter-days"
            value={filters.dateRangeDays}
            onChange={(e) =>
              setFilters((p) => ({
                ...p,
                dateRangeDays: Number(e.target.value),
              }))
            }
            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold"
          >
            <option value={7}>{isAr ? "آخر 7 أيام" : "Last 7 Days"}</option>
            <option value={30}>{isAr ? "آخر 30 يوماً" : "Last 30 Days"}</option>
            <option value={90}>{isAr ? "آخر 90 يوماً" : "Last 90 Days"}</option>
            <option value={365}>{isAr ? "آخر سنة" : "Last 12 Months"}</option>
            <option value={0}>{isAr ? "كافة الفترات" : "All Time"}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="bi-filter-dept"
            className="block font-bold text-slate-500 mb-1"
          >
            {isAr ? "القسم" : "Department"}
          </label>
          <select
            id="bi-filter-dept"
            value={filters.departmentId}
            onChange={(e) =>
              setFilters((p) => ({ ...p, departmentId: e.target.value }))
            }
            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold"
          >
            <option value="ALL">
              {isAr ? "جميع الأقسام" : "All Departments"}
            </option>
            {departments
              .filter((d) => d.isActive)
              .map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {isAr ? d.nameAr : d.nameEn || d.nameAr}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="bi-filter-branch"
            className="block font-bold text-slate-500 mb-1"
          >
            {isAr ? "الفرع" : "Branch"}
          </label>
          <select
            id="bi-filter-branch"
            value={filters.branchId}
            onChange={(e) =>
              setFilters((p) => ({ ...p, branchId: e.target.value }))
            }
            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold"
          >
            <option value="ALL">{isAr ? "جميع الفروع" : "All Branches"}</option>
            {branches.map((b) => (
              <option key={b.branchId} value={b.branchId}>
                {isAr ? b.branchNameAr : b.branchNameEn || b.branchNameAr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="bi-filter-user"
            className="block font-bold text-slate-500 mb-1"
          >
            {isAr ? "المندوب / الموظف" : "Merchandiser / Rep"}
          </label>
          <select
            id="bi-filter-user"
            value={filters.userId}
            onChange={(e) =>
              setFilters((p) => ({ ...p, userId: e.target.value }))
            }
            className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 font-bold"
          >
            <option value="ALL">
              {isAr ? "جميع الموظفين" : "All Employees"}
            </option>
            {users.map((u) => (
              <option key={u.userId} value={u.userId}>
                {isAr
                  ? u.userNameAr || u.username
                  : u.userNameEn || u.userNameAr || u.username}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <BiKpiStrip
        lang={lang}
        totalRecords={kpis.totalRecords}
        doneRecords={kpis.doneRecords}
        fieldCompletionPercent={kpis.fieldCompletionPercent}
        totalWorkflows={kpis.totalWorkflows}
        approvedWorkflows={kpis.approvedWorkflows}
        overdueWorkflows={kpis.overdueWorkflows}
        slaCompliancePercent={kpis.slaCompliancePercent}
        avgTurnaroundHours={kpis.avgTurnaroundHours}
        activeRepsCount={kpis.activeRepsCount}
        photoCount={photoItems.length}
      />

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "overview"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>{isAr ? "النظرة التنفيذية" : "Executive Overview"}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("scorecard")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "scorecard"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>{isAr ? "تقييم المتاجر" : "Store Scorecard"}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pivot")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "pivot"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Table2 className="w-3.5 h-3.5" />
          <span>
            {isAr ? "التحليل المحوري الديناميكي" : "Dynamic Field Pivot"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("photos")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "photos"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{isAr ? "معرض التدقيق المصور" : "Photo Audit Gallery"}</span>
          {photoItems.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === "photos"
                  ? "bg-white text-purple-900"
                  : "bg-purple-100 text-purple-900"
              }`}
            >
              {photoItems.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("alerts")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "alerts"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>{isAr ? "تنبيهات KPI" : "KPI Alerts"}</span>
          {(biAlertRules || []).length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === "alerts"
                  ? "bg-white text-purple-900"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {(biAlertRules || []).length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("saved")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
            activeTab === "saved"
              ? "bg-purple-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>{isAr ? "التقارير المحفوظة" : "Saved Reports"}</span>
          {savedReports.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === "saved"
                  ? "bg-white text-purple-900"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {savedReports.length}
            </span>
          )}
        </button>

        {effectivePerms.canExportReports && (
          <button
            type="button"
            onClick={() => setActiveTab("connector")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              activeTab === "connector"
                ? "bg-purple-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isAr ? "موصل BigQuery / Power BI" : "BI Connector"}</span>
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <BiCharts
          lang={lang}
          trends={dailyTrends}
          branchComparison={branchComparison}
          departmentComparison={departmentComparison}
          workflowStatusBreakdown={{
            approved: kpis.approvedWorkflows,
            pending: kpis.pendingWorkflows,
            returned: kpis.returnedWorkflows,
            rejected: kpis.rejectedWorkflows,
          }}
          leaderboard={leaderboard}
          onDrillBranch={(branchId, label) =>
            setDrillDown({
              title: isAr
                ? `تفاصيل الفرع: ${label}`
                : `Branch Details: ${label}`,
              records: filteredRecords.filter((r) => r.branchId === branchId),
              workflows: filteredWorkflows.filter(
                (w) => w.branchId === branchId,
              ),
            })
          }
          onDrillDepartment={(deptId, label) =>
            setDrillDown({
              title: isAr
                ? `تفاصيل القسم: ${label}`
                : `Department Details: ${label}`,
              records: [],
              workflows: filteredWorkflows.filter(
                (w) => (w.departmentId || "UNASSIGNED") === deptId,
              ),
            })
          }
          onDrillUser={(uid, label) =>
            setDrillDown({
              title: isAr
                ? `نشاط الموظف: ${label}`
                : `Employee Activity: ${label}`,
              records: filteredRecords.filter((r) => r.assignedUserId === uid),
              workflows: filteredWorkflows.filter((w) => w.requesterId === uid),
            })
          }
        />
      )}

      {activeTab === "scorecard" && (
        <BiStoreScorecardTab
          lang={lang}
          records={filteredRecords}
          recordResponses={recordResponses}
          branches={branches}
          canExport={effectivePerms.canExportReports}
          onSelectStore={(storeKey, storeName) =>
            setDrillDown({
              title: isAr
                ? `سجل زيارات المتجر: ${storeName}`
                : `Store Visit History: ${storeName}`,
              records: filteredRecords.filter(
                (r) => (r.targetId || r.targetName || r.recordId) === storeKey,
              ),
              workflows: [],
            })
          }
        />
      )}

      {activeTab === "alerts" && (
        <BiAlertsTab
          lang={lang}
          rules={biAlertRules || []}
          departments={departments}
          branches={branches}
          requests={requests}
          onSaveRule={saveBiAlertRule}
          onDeleteRule={deleteBiAlertRule}
          onRunSweepNow={runBiAlertSweepNow}
        />
      )}

      {activeTab === "pivot" && (
        <BiDynamicPivotTab
          lang={lang}
          config={pivotConfig}
          onChangeConfig={(patch) =>
            setPivotConfig((prev) => ({ ...prev, ...patch }))
          }
          requests={requests}
          procedures={procedures}
          fields={fields}
          records={filteredRecords}
          recordResponses={recordResponses}
          workflows={filteredWorkflows}
          branches={branches}
          departments={departments}
          users={users}
          canExport={effectivePerms.canExportReports}
          onOpenSaveModal={() => setSaveModalOpen(true)}
        />
      )}

      {activeTab === "photos" && (
        <BiPhotoAuditTab lang={lang} photos={photoItems} requests={requests} />
      )}

      {activeTab === "saved" && (
        <BiSavedReportsTab
          lang={lang}
          reports={savedReports}
          currentUserId={currentUser?.userId || ""}
          isAdmin={isAdmin}
          onLoadReport={handleLoadSavedReport}
          onDeleteReport={handleDeleteSavedReport}
        />
      )}

      {activeTab === "connector" && effectivePerms.canExportReports && (
        <BiConnectorTab
          lang={lang}
          dateRangeDays={filters.dateRangeDays}
          departmentId={filters.departmentId}
          branchId={filters.branchId}
          canSendDigest={canRebuildSnapshot}
          onSendDigest={sendExecutiveBiDigestNow}
          onExportDataset={exportBiDataset}
        />
      )}

      <SaveBiReportModal
        isOpen={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        lang={lang}
        canShareCompany={isAdmin || effectivePerms.canViewAllDepartments}
        onSave={handleSaveReport}
      />

      <BiDrillDownDrawer
        lang={lang}
        context={drillDown}
        canExport={effectivePerms.canExportReports}
        onClose={() => setDrillDown(null)}
      />
    </div>
  );
};

export default AdminBiHub;
