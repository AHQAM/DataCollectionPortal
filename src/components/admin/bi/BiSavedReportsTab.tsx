import React from "react";
import { Bookmark, Play, Trash2, Globe, Building2, Lock } from "lucide-react";
import { SavedBiReport } from "../../../types";

interface BiSavedReportsTabProps {
  lang: "ar" | "en";
  reports: SavedBiReport[];
  currentUserId: string;
  isAdmin: boolean;
  onLoadReport: (report: SavedBiReport) => void;
  onDeleteReport: (reportId: string) => void;
}

export const BiSavedReportsTab: React.FC<BiSavedReportsTabProps> = ({
  lang,
  reports,
  currentUserId,
  isAdmin,
  onLoadReport,
  onDeleteReport,
}) => {
  const isAr = lang === "ar";

  if (reports.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
        <Bookmark className="w-10 h-10 text-purple-300 mx-auto" />
        <h3 className="font-extrabold text-sm text-slate-800">
          {isAr ? "لا توجد تقارير محفوظة بعد" : "No saved BI reports yet"}
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {isAr
            ? "كوّن أي تحليل في تبويب التحليل المحوري ثم اضغط «حفظ هذا التقرير» لمشاركته مع قسمك أو الشركة."
            : "Configure any view in Dynamic Field Pivot and click 'Save Report View' to reuse or share it across your department or company."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {reports.map((rep) => {
        const canDelete = isAdmin || rep.createdBy === currentUserId;
        const VisIcon =
          rep.visibility === "COMPANY"
            ? Globe
            : rep.visibility === "DEPARTMENT"
              ? Building2
              : Lock;
        const visLabel =
          rep.visibility === "COMPANY"
            ? isAr
              ? "الشركة"
              : "Company"
            : rep.visibility === "DEPARTMENT"
              ? isAr
                ? "القسم"
                : "Department"
              : isAr
                ? "خاص"
                : "Private";

        return (
          <div
            key={rep.reportId}
            className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-purple-300 transition-all"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                  {rep.dataSource} • {rep.groupBy}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                  <VisIcon className="w-3 h-3" />
                  {visLabel}
                </span>
              </div>

              <h4 className="font-extrabold text-sm text-slate-900">
                {isAr ? rep.titleAr : rep.titleEn || rep.titleAr}
              </h4>

              {rep.descriptionAr && (
                <p className="text-xs text-slate-500 line-clamp-2">
                  {rep.descriptionAr}
                </p>
              )}

              <div className="text-[11px] text-slate-400">
                {isAr ? "الدالة:" : "Aggregation:"}{" "}
                <strong className="text-slate-600">
                  {rep.metricAggregation.toUpperCase()}
                </strong>
                {rep.metricFieldKey ? ` (${rep.metricFieldKey})` : ""}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onLoadReport(rep)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-900 hover:bg-purple-950 text-white text-xs font-extrabold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isAr ? "تشغيل التقرير" : "Open View"}</span>
              </button>

              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDeleteReport(rep.reportId)}
                  aria-label={isAr ? "حذف التقرير" : "Delete report"}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
