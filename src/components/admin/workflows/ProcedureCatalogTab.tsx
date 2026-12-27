import React, { useMemo } from "react";
import {
  FileCheck2,
  Play,
  Edit2,
  Rocket,
  Archive,
  Trash2,
  Plus,
  Building2,
  GitMerge,
} from "lucide-react";
import { Department, ProcedureDefinition } from "../../../types";

interface ProcedureCatalogTabProps {
  lang: "ar" | "en";
  procedures: ProcedureDefinition[];
  departments: Department[];
  canManage: boolean;
  searchQuery: string;
  departmentFilter: string;
  onStartProcedure: (proc: ProcedureDefinition) => void;
  onCreateProcedure: () => void;
  onEditProcedure: (proc: ProcedureDefinition) => void;
  onPublishProcedure: (proc: ProcedureDefinition) => void;
  onArchiveProcedure: (proc: ProcedureDefinition) => void;
  onDeleteProcedure: (proc: ProcedureDefinition) => void;
}

export const ProcedureCatalogTab: React.FC<ProcedureCatalogTabProps> = ({
  lang,
  procedures,
  departments,
  canManage,
  searchQuery,
  departmentFilter,
  onStartProcedure,
  onCreateProcedure,
  onEditProcedure,
  onPublishProcedure,
  onArchiveProcedure,
  onDeleteProcedure,
}) => {
  const isAr = lang === "ar";

  const deptMap = useMemo(() => {
    const m = new Map<string, Department>();
    departments.forEach((d) => m.set(d.departmentId, d));
    return m;
  }, [departments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return procedures.filter((p) => {
      if (!canManage && p.status !== "Published") return false;
      if (departmentFilter !== "ALL") {
        if (departmentFilter === "COMPANY" && p.departmentId) return false;
        if (
          departmentFilter !== "COMPANY" &&
          p.departmentId !== departmentFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.titleAr.toLowerCase().includes(q) ||
        (p.titleEn || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      );
    });
  }, [procedures, canManage, searchQuery, departmentFilter]);

  if (filtered.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <FileCheck2 className="w-10 h-10 text-purple-300 mx-auto" />
        <h3 className="font-extrabold text-sm text-slate-800">
          {isAr
            ? "لا توجد إجراءات متاحة في الكتالوج حالياً"
            : "No procedures in the catalog yet"}
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {isAr
            ? "يمكنك بناء أي إجراء داخلي (إجازة، سلفة، اعتماد خصم، تقرير ميرشندايزر، طلب IT) مع حقول مخصصة ومراحل اعتماد متعددة."
            : "Create any internal procedure (HR Leave, Discount Approval, Merchandiser Report, IT Request) with custom fields and multi-step approval routing."}
        </p>
        {canManage && (
          <button
            type="button"
            onClick={onCreateProcedure}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? "إنشاء أول إجراء" : "Create First Procedure"}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {filtered.map((proc) => {
        const dept = proc.departmentId ? deptMap.get(proc.departmentId) : null;
        const statusClass =
          proc.status === "Published"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : proc.status === "Draft"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-slate-100 text-slate-600 border-slate-200";

        return (
          <div
            key={proc.procedureId}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between gap-4 hover:border-purple-300 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                      {proc.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusClass}`}
                    >
                      {proc.status}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-sm text-slate-900 mt-1.5">
                    {isAr ? proc.titleAr : proc.titleEn || proc.titleAr}
                  </h3>
                </div>
              </div>

              {(proc.descriptionAr || proc.descriptionEn) && (
                <p className="text-[11px] text-slate-500 line-clamp-2">
                  {isAr
                    ? proc.descriptionAr || proc.descriptionEn
                    : proc.descriptionEn || proc.descriptionAr}
                </p>
              )}

              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 pt-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200">
                  <Building2 className="w-3 h-3 text-slate-400" />
                  {dept
                    ? isAr
                      ? dept.nameAr
                      : dept.nameEn || dept.nameAr
                    : isAr
                      ? "عام للشركة"
                      : "Company-Wide"}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-50 text-purple-800 border border-purple-100 font-bold">
                  <GitMerge className="w-3 h-3" />
                  {proc.approvalSteps.length}{" "}
                  {isAr ? "مراحل اعتماد" : "approval steps"}
                </span>
                <span className="text-[10px] text-slate-400 font-bold">
                  {proc.fields.length} {isAr ? "حقول" : "fields"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              {proc.status === "Published" ? (
                <button
                  type="button"
                  onClick={() => onStartProcedure(proc)}
                  className="flex-1 px-3 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isAr ? "تقديم طلب جديد" : "Start Request"}</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-400 font-bold">
                  {isAr ? "غير منشور بعد" : "Not published"}
                </span>
              )}

              {canManage && (
                <div className="flex items-center gap-1">
                  {proc.status !== "Published" && (
                    <button
                      type="button"
                      onClick={() => onPublishProcedure(proc)}
                      className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                      title={isAr ? "نشر الإجراء" : "Publish"}
                    >
                      <Rocket className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditProcedure(proc)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-purple-700 hover:bg-purple-50 cursor-pointer"
                    title={isAr ? "تعديل" : "Edit"}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {proc.status === "Published" && (
                    <button
                      type="button"
                      onClick={() => onArchiveProcedure(proc)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                      title={isAr ? "أرشفة" : "Archive"}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteProcedure(proc)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title={isAr ? "حذف" : "Delete"}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
