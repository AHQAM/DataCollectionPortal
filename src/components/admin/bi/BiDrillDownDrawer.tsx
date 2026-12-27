import React from "react";
import { X, Download, FileText, ClipboardCheck } from "lucide-react";
import { RecordItem, WorkflowInstance } from "../../../types";
import { exportBiRowsToExcel } from "../../../utils/biEngine";

export interface BiDrillDownContext {
  title: string;
  subtitle?: string;
  records: RecordItem[];
  workflows: WorkflowInstance[];
}

interface BiDrillDownDrawerProps {
  lang: "ar" | "en";
  context: BiDrillDownContext | null;
  canExport: boolean;
  onClose: () => void;
}

export const BiDrillDownDrawer: React.FC<BiDrillDownDrawerProps> = ({
  lang,
  context,
  canExport,
  onClose,
}) => {
  const isAr = lang === "ar";
  if (!context) return null;

  const handleExport = () => {
    const rows = [
      ...context.records.map((r) => ({
        Type: "FIELD_RECORD",
        Ref: r.targetId || r.recordId,
        Title: r.targetName || r.targetId || r.recordId,
        Status: r.recordStatus,
        Date: r.submittedAt || r.createdAt || "",
      })),
      ...context.workflows.map((w) => ({
        Type: "WORKFLOW",
        Ref: w.referenceNo,
        Title: isAr
          ? w.procedureTitleAr
          : w.procedureTitleEn || w.procedureTitleAr,
        Status: w.status,
        Date: w.submittedAt || w.createdAt || "",
      })),
    ];
    void exportBiRowsToExcel(rows, "DrillDown", "bi-drilldown-details.xlsx");
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex justify-end">
      <div className="bg-white w-full max-w-xl h-full shadow-2xl border-s border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm text-slate-900">
              {context.title}
            </h3>
            {context.subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">
                {context.subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canExport &&
              (context.records.length > 0 || context.workflows.length > 0) && (
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
              )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? "إغلاق" : "Close"}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {context.records.length > 0 && (
            <div className="space-y-2">
              <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-purple-700" />
                <span>
                  {isAr
                    ? `السجلات الميدانية (${context.records.length})`
                    : `Field Records (${context.records.length})`}
                </span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {context.records.slice(0, 50).map((r) => (
                  <div
                    key={r.recordId}
                    className="p-3 flex items-center justify-between gap-2 bg-white hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {r.targetName || r.targetId || r.recordId}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {r.targetId || r.recordId}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] shrink-0">
                      {r.recordStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {context.workflows.length > 0 && (
            <div className="space-y-2">
              <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                <span>
                  {isAr
                    ? `طلبات الإجراءات (${context.workflows.length})`
                    : `Workflow Requests (${context.workflows.length})`}
                </span>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {context.workflows.slice(0, 50).map((w) => (
                  <div
                    key={w.instanceId}
                    className="p-3 flex items-center justify-between gap-2 bg-white hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">
                        {isAr
                          ? w.procedureTitleAr
                          : w.procedureTitleEn || w.procedureTitleAr}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {w.referenceNo} •{" "}
                        {isAr ? w.requesterNameAr : w.requesterNameEn}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-900 font-bold text-[10px] shrink-0">
                      {w.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {context.records.length === 0 && context.workflows.length === 0 && (
            <div className="text-center py-10 text-slate-400 font-bold">
              {isAr ? "لا توجد عناصر تفصيلية." : "No underlying records found."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
