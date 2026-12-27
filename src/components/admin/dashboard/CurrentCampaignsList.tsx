import React from "react";
import { useTranslation } from "react-i18next";
import { Clock, ArrowUpRight, FolderOpen } from "lucide-react";
import { RequestItem } from "../../../types";

interface CurrentCampaignsListProps {
  lang?: "ar" | "en";
  onNavigate: (module: string) => void;
  requests: RequestItem[];
}

export const CurrentCampaignsList: React.FC<CurrentCampaignsListProps> = ({
  lang,
  onNavigate,
  requests,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = lang || (i18n.language as "ar" | "en") || "ar";
  const isAr = currentLang === "ar";

  return (
    <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>{t("dashboard.currentCampaigns", { lng: currentLang })}</span>
          </h2>
          <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/70 px-2 py-0.5 rounded-full tabular-nums">
            {requests.length}
          </span>
        </div>

        {requests.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <FolderOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-400 font-semibold">
              {isAr
                ? "لا توجد حملات ميدانية حالياً."
                : "No field campaigns created yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {requests.slice(0, 4).map((req) => (
              <div
                key={req.requestId}
                className="p-3 rounded-xl bg-slate-50/70 border border-slate-200/70 hover:border-indigo-200 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="font-bold text-xs text-slate-900 line-clamp-1">
                    {isAr ? req.titleAr : req.titleEn}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      req.status === "Published"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : req.status === "Archived"
                          ? "bg-slate-100 text-slate-600 border border-slate-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                  <span className="font-mono font-semibold text-indigo-600">
                    {req.requestCode}
                  </span>
                  <span className="tabular-nums">
                    {t("dashboard.due", { lng: currentLang })}
                    {new Date(req.dueAt).toLocaleDateString(
                      isAr ? "ar-SA" : "en-US",
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-100 mt-4">
        <button
          type="button"
          onClick={() => onNavigate("requests")}
          className="w-full h-10 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>{t("dashboard.manageAllRequests", { lng: currentLang })}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
