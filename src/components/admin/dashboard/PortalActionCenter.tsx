import React from "react";
import {
  ClipboardCheck,
  Megaphone,
  BellRing,
  FolderKanban,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { CompanyAnnouncement, WorkflowInstance } from "../../../types";

interface PortalActionCenterProps {
  lang: "ar" | "en";
  pendingApprovals: WorkflowInstance[];
  urgentAnnouncements: CompanyAnnouncement[];
  publishedProceduresCount: number;
  publishedAnnouncementsCount: number;
  activeBiAlertsCount: number;
  onNavigate: (moduleId: string) => void;
}

export const PortalActionCenter: React.FC<PortalActionCenterProps> = ({
  lang,
  pendingApprovals,
  urgentAnnouncements,
  publishedProceduresCount,
  publishedAnnouncementsCount,
  activeBiAlertsCount,
  onNavigate,
}) => {
  const isAr = lang === "ar";
  const hasActionItems =
    pendingApprovals.length > 0 || urgentAnnouncements.length > 0;

  return (
    <div className="space-y-4">
      {/* Enterprise Operations Pulse Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate("workflows")}
          className="text-start bg-white hover:border-purple-300 rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "الإجراءات المنشورة" : "Published Procedures"}</span>
            <FolderKanban className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-black text-slate-900">
              {publishedProceduresCount}
            </span>
            <span className="text-[11px] font-bold text-purple-700 inline-flex items-center gap-0.5 group-hover:underline">
              {isAr ? "فتح" : "Open"}
              <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("workflows")}
          className={`text-start rounded-2xl p-3.5 border shadow-2xs transition-all group cursor-pointer ${
            pendingApprovals.length > 0
              ? "bg-amber-50/70 border-amber-200 hover:border-amber-400"
              : "bg-white border-slate-200/80 hover:border-purple-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 font-bold">
            <span>{isAr ? "بانتظار اعتمادك" : "Awaiting Your Approval"}</span>
            <ClipboardCheck
              className={`w-4 h-4 ${
                pendingApprovals.length > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span
              className={`text-xl font-black ${
                pendingApprovals.length > 0
                  ? "text-amber-800"
                  : "text-emerald-700"
              }`}
            >
              {pendingApprovals.length}
            </span>
            <span className="text-[11px] font-bold text-slate-600 inline-flex items-center gap-0.5 group-hover:underline">
              {pendingApprovals.length > 0
                ? isAr
                  ? "مراجعة الآن"
                  : "Review now"
                : isAr
                  ? "لا يوجد تأخير"
                  : "All clear"}
              <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("announcements")}
          className={`text-start rounded-2xl p-3.5 border shadow-2xs transition-all group cursor-pointer ${
            urgentAnnouncements.length > 0
              ? "bg-rose-50/70 border-rose-200 hover:border-rose-400"
              : "bg-white border-slate-200/80 hover:border-purple-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 font-bold">
            <span>{isAr ? "التعميمات والسياسات" : "Company Notices"}</span>
            <Megaphone
              className={`w-4 h-4 ${
                urgentAnnouncements.length > 0
                  ? "text-rose-600"
                  : "text-indigo-600"
              }`}
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-black text-slate-900">
              {publishedAnnouncementsCount}
            </span>
            <span
              className={`text-[11px] font-bold inline-flex items-center gap-0.5 group-hover:underline ${
                urgentAnnouncements.length > 0
                  ? "text-rose-700"
                  : "text-indigo-700"
              }`}
            >
              {urgentAnnouncements.length > 0
                ? isAr
                  ? `${urgentAnnouncements.length} بانتظار الإقرار`
                  : `${urgentAnnouncements.length} need ack`
                : isAr
                  ? "مركز التعميمات"
                  : "Company Hub"}
              <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("bi_hub")}
          className="text-start bg-white hover:border-purple-300 rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>{isAr ? "قواعد تنبيه KPI" : "Active BI Alerts"}</span>
            <BellRing className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-black text-slate-900">
              {activeBiAlertsCount}
            </span>
            <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-0.5 group-hover:underline">
              {isAr ? "مركز BI" : "BI Hub"}
              <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </button>
      </div>

      {/* Live Action Cards (Only rendered when there are pending approvals or unacknowledged notices) */}
      {hasActionItems && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {urgentAnnouncements.length > 0 && (
            <div className="bg-white rounded-2xl border border-rose-200 p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>
                    {isAr
                      ? `تعميمات بانتظار إقرار القراءة (${urgentAnnouncements.length})`
                      : `Notices Awaiting Acknowledgement (${urgentAnnouncements.length})`}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("announcements")}
                  className="text-[11px] font-extrabold text-rose-700 hover:underline cursor-pointer"
                >
                  {isAr ? "عرض الكل" : "View all"}
                </button>
              </div>
              <div className="space-y-2">
                {urgentAnnouncements.slice(0, 3).map((ann) => (
                  <button
                    key={ann.announcementId}
                    type="button"
                    onClick={() => onNavigate("announcements")}
                    className="w-full text-start p-2.5 rounded-xl bg-rose-50/60 hover:bg-rose-100/70 border border-rose-100 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {isAr ? ann.titleAr : ann.titleEn || ann.titleAr}
                      </div>
                      <div className="text-[10px] text-rose-700 font-bold">
                        {ann.category} • {ann.priority}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-white text-rose-700 text-[10px] font-extrabold border border-rose-200 shrink-0">
                      {isAr ? "إقرار" : "Ack"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {pendingApprovals.length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>
                    {isAr
                      ? `طلبات بانتظار قرارك (${pendingApprovals.length})`
                      : `Pending Approvals Inbox (${pendingApprovals.length})`}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate("workflows")}
                  className="text-[11px] font-extrabold text-amber-800 hover:underline cursor-pointer"
                >
                  {isAr ? "فتح الصندوق" : "Open inbox"}
                </button>
              </div>
              <div className="space-y-2">
                {pendingApprovals.slice(0, 3).map((wf) => (
                  <button
                    key={wf.instanceId}
                    type="button"
                    onClick={() => onNavigate("workflows")}
                    className="w-full text-start p-2.5 rounded-xl bg-amber-50/60 hover:bg-amber-100/70 border border-amber-100 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {isAr
                          ? wf.procedureTitleAr
                          : wf.procedureTitleEn || wf.procedureTitleAr}
                      </div>
                      <div className="text-[10px] text-slate-600 font-bold truncate">
                        <span className="font-mono text-purple-800">
                          {wf.referenceNo}
                        </span>{" "}
                        • {isAr ? wf.requesterNameAr : wf.requesterNameEn}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-purple-900 text-white text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {isAr ? "مراجعة" : "Review"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
