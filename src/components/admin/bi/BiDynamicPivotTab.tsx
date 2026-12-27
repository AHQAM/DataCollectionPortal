import React, { useMemo } from "react";
import { BookmarkPlus, Download, FileSpreadsheet, Table2 } from "lucide-react";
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
} from "../../../types";
import {
  computeDynamicPivot,
  exportBiRowsToCsv,
  exportBiRowsToExcel,
  getAvailableFieldsForSource,
} from "../../../utils/biEngine";

export interface PivotConfigState {
  dataSource: BiDataSource;
  sourceId: string;
  groupBy: BiGroupBy;
  metricFieldKey: string;
  aggregation: BiMetricAggregation;
}

interface BiDynamicPivotTabProps {
  lang: "ar" | "en";
  config: PivotConfigState;
  onChangeConfig: (patch: Partial<PivotConfigState>) => void;
  requests: RequestItem[];
  procedures: ProcedureDefinition[];
  fields: RequestField[];
  records: RecordItem[];
  recordResponses: Record<string, Record<string, unknown>>;
  workflows: WorkflowInstance[];
  branches: Branch[];
  departments: Department[];
  users: User[];
  canExport: boolean;
  onOpenSaveModal: () => void;
}

export const BiDynamicPivotTab: React.FC<BiDynamicPivotTabProps> = ({
  lang,
  config,
  onChangeConfig,
  requests,
  procedures,
  fields,
  records,
  recordResponses,
  workflows,
  branches,
  departments,
  users,
  canExport,
  onOpenSaveModal,
}) => {
  const isAr = lang === "ar";

  const availableFields = useMemo(
    () =>
      getAvailableFieldsForSource({
        dataSource: config.dataSource,
        sourceId: config.sourceId,
        fields,
        procedures,
        lang,
      }),
    [config.dataSource, config.sourceId, fields, procedures, lang],
  );

  const pivotRows = useMemo(
    () =>
      computeDynamicPivot({
        dataSource: config.dataSource,
        sourceId: config.sourceId,
        groupBy: config.groupBy,
        metricFieldKey: config.metricFieldKey,
        aggregation: config.aggregation,
        records,
        recordResponses,
        workflows,
        branches,
        departments,
        users,
        lang,
      }),
    [
      config,
      records,
      recordResponses,
      workflows,
      branches,
      departments,
      users,
      lang,
    ],
  );

  const maxMetric = Math.max(
    1,
    ...pivotRows.map((r) => Math.max(0, r.metricValue)),
  );

  const buildExportRows = () =>
    pivotRows.map((r) => ({
      [isAr ? "المجموعة / القيمة" : "Group / Value"]: r.groupLabel,
      [isAr ? "عدد السجلات" : "Record Count"]: r.count,
      [isAr ? "القيمة المحسوبة" : "Metric Value"]: r.metricValue,
      [isAr ? "الحصة %" : "Share %"]: `${r.sharePercent}%`,
    }));

  return (
    <div className="space-y-4">
      {/* Configurable Pivot Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="bi-pivot-source"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "مصدر البيانات" : "Data Source"}
            </label>
            <select
              id="bi-pivot-source"
              value={config.dataSource}
              onChange={(e) =>
                onChangeConfig({
                  dataSource: e.target.value as BiDataSource,
                  sourceId: "",
                  metricFieldKey: "",
                })
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="FIELD_CAMPAIGNS">
                {isAr ? "حملات الميرشندايزر والميدان" : "Field & Merchandising"}
              </option>
              <option value="WORKFLOWS">
                {isAr ? "الإجراءات والاعتمادات" : "Internal Procedures"}
              </option>
              <option value="COMBINED">
                {isAr ? "مدمج (ميداني + إجراءات)" : "Combined (All)"}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-pivot-entity"
              className="block font-bold text-slate-600 mb-1"
            >
              {config.dataSource === "WORKFLOWS"
                ? isAr
                  ? "الإجراء المحدد"
                  : "Procedure"
                : isAr
                  ? "الحملة المحددة"
                  : "Campaign"}
            </label>
            <select
              id="bi-pivot-entity"
              value={config.sourceId}
              disabled={config.dataSource === "COMBINED"}
              onChange={(e) =>
                onChangeConfig({ sourceId: e.target.value, metricFieldKey: "" })
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100"
            >
              <option value="">{isAr ? "— الكل —" : "— All —"}</option>
              {config.dataSource === "WORKFLOWS"
                ? procedures.map((p) => (
                    <option key={p.procedureId} value={p.procedureId}>
                      {isAr ? p.titleAr : p.titleEn || p.titleAr}
                    </option>
                  ))
                : requests.map((r) => (
                    <option key={r.requestId} value={r.requestId}>
                      {isAr ? r.titleAr : r.titleEn || r.titleAr}
                    </option>
                  ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-pivot-groupby"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "التجميع حسب" : "Group By"}
            </label>
            <select
              id="bi-pivot-groupby"
              value={config.groupBy}
              onChange={(e) =>
                onChangeConfig({ groupBy: e.target.value as BiGroupBy })
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="branch">{isAr ? "الفرع" : "Branch"}</option>
              <option value="department">
                {isAr ? "القسم" : "Department"}
              </option>
              <option value="region">
                {isAr ? "المنطقة / الكود" : "Region / Code"}
              </option>
              <option value="user">
                {isAr ? "الموظف / المندوب" : "Employee / Rep"}
              </option>
              <option value="status">{isAr ? "الحالة" : "Status"}</option>
              <option value="date">{isAr ? "التاريخ" : "Date"}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-pivot-field"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "حقل التحليل (اختياري)" : "Dynamic Field (Optional)"}
            </label>
            <select
              id="bi-pivot-field"
              value={config.metricFieldKey}
              onChange={(e) =>
                onChangeConfig({ metricFieldKey: e.target.value })
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="">
                {isAr ? "— عدد السجلات —" : "— Record Count —"}
              </option>
              {availableFields.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label} ({f.fieldType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bi-pivot-agg"
              className="block font-bold text-slate-600 mb-1"
            >
              {isAr ? "دالة الحساب" : "Aggregation"}
            </label>
            <select
              id="bi-pivot-agg"
              value={config.aggregation}
              onChange={(e) =>
                onChangeConfig({
                  aggregation: e.target.value as BiMetricAggregation,
                })
              }
              className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="count">
                {isAr ? "العدد / التوزيع" : "Count / Distribution"}
              </option>
              <option value="sum">{isAr ? "المجموع (Sum)" : "Sum"}</option>
              <option value="avg">{isAr ? "المتوسط (Avg)" : "Average"}</option>
              <option value="min">{isAr ? "الحد الأدنى (Min)" : "Min"}</option>
              <option value="max">{isAr ? "الحد الأقصى (Max)" : "Max"}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onOpenSaveModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-900 hover:bg-purple-950 text-white font-extrabold cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>{isAr ? "حفظ هذا التقرير" : "Save Report View"}</span>
          </button>

          {canExport && (
            <>
              <button
                type="button"
                disabled={pivotRows.length === 0}
                onClick={() =>
                  void exportBiRowsToExcel(
                    buildExportRows(),
                    "BI_Pivot",
                    `bi_pivot_${new Date().toISOString().slice(0, 10)}.xlsx`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                disabled={pivotRows.length === 0}
                onClick={() =>
                  exportBiRowsToCsv(
                    buildExportRows(),
                    `bi_pivot_${new Date().toISOString().slice(0, 10)}.csv`,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Pivot Visual + Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Table2 className="w-4 h-4 text-purple-700" />
            <span>
              {isAr
                ? `نتائج التحليل المحوري (${pivotRows.length} مجموعة)`
                : `Dynamic Pivot Results (${pivotRows.length} groups)`}
            </span>
          </h3>
        </div>

        {pivotRows.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">
            {isAr
              ? "لا توجد بيانات مطابقة لإعدادات التحليل الحالية."
              : "No data matches the selected pivot dimensions."}
          </p>
        ) : (
          <div className="space-y-3">
            {pivotRows.slice(0, 20).map((row) => {
              const barPct = Math.round(
                (Math.max(0, row.metricValue) / maxMetric) * 100,
              );
              return (
                <div key={row.groupKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-800 truncate">
                      {row.groupLabel}
                    </span>
                    <span className="font-mono font-extrabold text-purple-900 shrink-0">
                      {row.metricValue.toLocaleString()} ({row.sharePercent}% •{" "}
                      {row.count} {isAr ? "سجل" : "rows"})
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-700 to-fuchsia-600 rounded-full"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
