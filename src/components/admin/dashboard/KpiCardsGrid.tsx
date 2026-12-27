import React from "react";
import { useTranslation } from "react-i18next";
import { FileText, TrendingUp, Layers, ShieldCheck } from "lucide-react";
import { User } from "../../../types";

interface KpiCardsGridProps {
  lang?: "ar" | "en";
  activeRequests: number;
  draftRequests: number;
  overallPercentage: number;
  totalAssignedRecords: number;
  completedRecords: number;
  pendingRecords: number;
  users: User[];
  lockedUsersCount: number;
  role?: string;
}

export const KpiCardsGrid: React.FC<KpiCardsGridProps> = ({
  lang,
  activeRequests,
  draftRequests,
  overallPercentage,
  totalAssignedRecords,
  completedRecords,
  pendingRecords,
  users,
  lockedUsersCount,
  role,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = lang || (i18n.language as "ar" | "en") || "ar";
  const isAdmin = role !== undefined ? role === "ADMIN" : true;

  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 ${isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"} gap-4`}
    >
      {/* Active Field Campaigns */}
      <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 hover:border-indigo-200 transition-colors">
        <div className="flex items-center justify-between text-slate-500 mb-3">
          <span className="text-xs font-bold">
            {t("dashboard.activeCampaigns", { lng: currentLang })}
          </span>
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
          {activeRequests}
        </div>
        <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5">
          <span className="font-bold text-indigo-700 tabular-nums">
            {draftRequests}
          </span>
          <span>{t("dashboard.inDraft", { lng: currentLang })}</span>
        </div>
      </div>

      {/* Overall Completion Percentage */}
      <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 hover:border-emerald-200 transition-colors">
        <div className="flex items-center justify-between text-slate-500 mb-3">
          <span className="text-xs font-bold">
            {t("dashboard.overallCompletion", { lng: currentLang })}
          </span>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
          {overallPercentage}%
        </div>
        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-2.5">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${overallPercentage}%` }}
          />
        </div>
      </div>

      {/* Total Assigned Records */}
      <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 hover:border-sky-200 transition-colors">
        <div className="flex items-center justify-between text-slate-500 mb-3">
          <span className="text-xs font-bold">
            {t("dashboard.totalRecords", { lng: currentLang })}
          </span>
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
          {totalAssignedRecords}
        </div>
        <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5 tabular-nums">
          <span className="font-bold text-emerald-600">
            {completedRecords} {t("status.completed", { lng: currentLang })}
          </span>
          <span className="text-slate-300">•</span>
          <span className="font-bold text-amber-600">
            {pendingRecords} {t("status.pending", { lng: currentLang })}
          </span>
        </div>
      </div>

      {/* Workforce & Access */}
      {isAdmin && (
        <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80 hover:border-violet-200 transition-colors">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold">
              {t("dashboard.securityAccess", { lng: currentLang })}
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {users.filter((u) => u.role === "REP").length}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-1.5">
            <span>{t("dashboard.authorizedUsers", { lng: currentLang })}</span>
            {lockedUsersCount > 0 && (
              <span className="text-rose-700 font-bold bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md tabular-nums">
                {lockedUsersCount} {t("status.locked", { lng: currentLang })}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
