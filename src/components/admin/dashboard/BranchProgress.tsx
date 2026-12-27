import React from "react";
import { useTranslation } from "react-i18next";
import { Building2, ArrowUpRight } from "lucide-react";
import { Branch } from "../../../types";

interface BranchStat {
  branch: Branch;
  total: number;
  completed: number;
  pct: number;
}

interface BranchProgressProps {
  lang?: "ar" | "en";
  onNavigate: (module: string) => void;
  branchStats: BranchStat[];
}

export const BranchProgress: React.FC<BranchProgressProps> = ({
  lang,
  onNavigate,
  branchStats,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = lang || (i18n.language as "ar" | "en") || "ar";
  const isAr = currentLang === "ar";

  return (
    <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h2 className="font-extrabold text-sm text-slate-900">
            {t("dashboard.branchCompletion", { lng: currentLang })}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("dashboard.branchComparison", { lng: currentLang })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("reports")}
          className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
        >
          <span>{t("dashboard.viewReports", { lng: currentLang })}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {branchStats.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 font-semibold">
          {isAr
            ? "لم يتم إضافة فروع بعد. أضف فروع الشركة من إدارة الفروع."
            : "No branches configured yet."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {branchStats.map(({ branch, total, completed, pct }) => (
            <div
              key={branch.branchId}
              className="p-3.5 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 text-indigo-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-xs text-slate-900 truncate">
                    {isAr ? branch.branchNameAr : branch.branchNameEn}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                  {total === 0 ? (
                    <span className="text-[11px] font-semibold text-slate-400">
                      0 / 0 {t("dashboard.recordsUnit", { lng: currentLang })}{" "}
                      (0%)
                    </span>
                  ) : (
                    <>
                      {completed} / {total}{" "}
                      {t("dashboard.recordsUnit", { lng: currentLang })} ({pct}
                      %)
                    </>
                  )}
                </div>
              </div>

              <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    pct >= 75
                      ? "bg-emerald-500"
                      : pct >= 40
                        ? "bg-indigo-600"
                        : total > 0
                          ? "bg-amber-500"
                          : "bg-slate-300"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
