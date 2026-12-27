import React from "react";
import { useTranslation } from "react-i18next";
import { Activity, ArrowUpRight } from "lucide-react";
import { AuditLog } from "../../../types";

interface RecentAuditActivityProps {
  lang?: "ar" | "en";
  onNavigate: (module: string) => void;
  auditLogs: AuditLog[];
}

export const RecentAuditActivity: React.FC<RecentAuditActivityProps> = ({
  lang,
  onNavigate,
  auditLogs,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = lang || (i18n.language as "ar" | "en") || "ar";
  const isAr = currentLang === "ar";

  return (
    <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] border border-slate-200/80">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Activity className="w-4 h-4" />
          </div>
          <h2 className="font-extrabold text-sm text-slate-900">
            {t("dashboard.recentAudit", { lng: currentLang })}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("audit")}
          className="text-xs text-indigo-600 hover:text-indigo-800 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <span>{t("dashboard.fullAuditTrail", { lng: currentLang })}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {auditLogs.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400 font-semibold">
          {isAr
            ? "لا توجد أحداث مسجلة مؤخراً."
            : "No recent audit activity yet."}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 text-xs">
          {auditLogs.slice(0, 5).map((log) => (
            <div
              key={log.logId}
              className="py-2.5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold shrink-0">
                  {log.action}
                </span>
                <span className="font-bold text-slate-800 truncate">
                  {log.userName}
                </span>
                <span className="text-slate-400 font-mono text-[11px] hidden sm:inline truncate">
                  {log.entityType} #{log.entityId}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                {new Date(log.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
