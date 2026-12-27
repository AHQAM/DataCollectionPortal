import React from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  FilePlus,
  Megaphone,
  Network,
  Settings,
  Calendar,
} from "lucide-react";

interface DashboardBannerProps {
  lang?: "ar" | "en";
  onNavigate: (module: string) => void;
  role?: string;
  pendingApprovalCount?: number;
  pendingAnnouncementCount?: number;
  canManageOrg?: boolean;
}

export const DashboardBanner: React.FC<DashboardBannerProps> = ({
  lang,
  onNavigate,
  role,
  pendingApprovalCount = 0,
  pendingAnnouncementCount = 0,
  canManageOrg = false,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang = lang || (i18n.language as "ar" | "en") || "ar";
  const isAdmin = role ? role === "ADMIN" : true;
  const showOrgShortcut = isAdmin || canManageOrg;

  const todayFormatted = new Date().toLocaleDateString(
    currentLang === "ar" ? "ar-SA" : "en-US",
    { weekday: "long", year: "numeric", month: "short", day: "numeric" },
  );

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Subtle Top Indigo Accent Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500" />

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                {t("dashboard.title", { lng: currentLang })}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Calendar className="w-3 h-3" />
                <span>{todayFormatted}</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {t("dashboard.subtitle", { lng: currentLang })}
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-500 max-w-2xl leading-relaxed">
              {t("dashboard.desc", { lng: currentLang })}
            </p>
          </div>

          {/* Primary Actions — clean wrap, never overflows or crushes heading */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("workflows")}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4 text-indigo-300" />
              <span>{t("nav.workflows", { lng: currentLang })}</span>
              {pendingApprovalCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
                  {pendingApprovalCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate("bi_hub")}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-indigo-800 text-xs font-bold transition-all cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              <span>{t("nav.biHub", { lng: currentLang })}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("requests")}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <FilePlus className="w-4 h-4" />
              <span>{t("dashboard.newRequest", { lng: currentLang })}</span>
            </button>
          </div>
        </div>

        {/* Secondary Quick Shortcuts Row */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 me-1">
            {currentLang === "ar" ? "وصول سريع:" : "Quick access:"}
          </span>

          <button
            type="button"
            onClick={() => onNavigate("announcements")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 text-slate-700 hover:text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Megaphone className="w-3.5 h-3.5 text-rose-500" />
            <span>
              {currentLang === "ar" ? "التعميمات والسياسات" : "Company Hub"}
            </span>
            {pendingAnnouncementCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums">
                {pendingAnnouncementCount}
              </span>
            )}
          </button>

          {showOrgShortcut && (
            <button
              type="button"
              onClick={() => onNavigate("organization")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 text-slate-700 hover:text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Network className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t("nav.organization", { lng: currentLang })}</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate("branches")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 text-slate-700 hover:text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-sky-600" />
              <span>{t("dashboard.branches", { lng: currentLang })}</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 text-slate-700 hover:text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
              title={t("dashboard.settingsTitle", { lng: currentLang })}
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span>{t("dashboard.settings", { lng: currentLang })}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
