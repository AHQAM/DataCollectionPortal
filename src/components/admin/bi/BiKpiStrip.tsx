import React from "react";
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
  Camera,
  AlertTriangle,
} from "lucide-react";

interface BiKpiStripProps {
  lang: "ar" | "en";
  totalRecords: number;
  doneRecords: number;
  fieldCompletionPercent: number;
  totalWorkflows: number;
  approvedWorkflows: number;
  overdueWorkflows: number;
  slaCompliancePercent: number;
  avgTurnaroundHours: number;
  activeRepsCount: number;
  photoCount: number;
}

export const BiKpiStrip: React.FC<BiKpiStripProps> = ({
  lang,
  totalRecords,
  doneRecords,
  fieldCompletionPercent,
  totalWorkflows,
  approvedWorkflows,
  overdueWorkflows,
  slaCompliancePercent,
  avgTurnaroundHours,
  activeRepsCount,
  photoCount,
}) => {
  const isAr = lang === "ar";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {/* Field Completion */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span>
            {isAr ? "نسبة إنجاز الزيارات الميدانية" : "Field Completion Rate"}
          </span>
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="text-2xl font-extrabold text-emerald-700">
          {fieldCompletionPercent}%
        </div>
        <div className="text-[11px] text-slate-500">
          {isAr
            ? `${doneRecords} منجز من أصل ${totalRecords} سجل`
            : `${doneRecords} completed of ${totalRecords} records`}
        </div>
      </div>

      {/* SLA Compliance */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span>
            {isAr ? "الالتزام بمهلة الاعتماد (SLA)" : "Approval SLA Compliance"}
          </span>
          {overdueWorkflows > 0 ? (
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-purple-600" />
          )}
        </div>
        <div
          className={`text-2xl font-extrabold ${
            slaCompliancePercent >= 85 ? "text-purple-900" : "text-rose-700"
          }`}
        >
          {slaCompliancePercent}%
        </div>
        <div className="text-[11px] text-slate-500">
          {isAr
            ? `${approvedWorkflows} معتمد من ${totalWorkflows} (${overdueWorkflows} متأخر)`
            : `${approvedWorkflows} approved / ${totalWorkflows} (${overdueWorkflows} overdue)`}
        </div>
      </div>

      {/* Avg Turnaround */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span>
            {isAr ? "متوسط زمن دورة الاعتماد" : "Avg Approval Turnaround"}
          </span>
          <Clock className="w-4 h-4 text-sky-600" />
        </div>
        <div className="text-2xl font-extrabold text-slate-900">
          {avgTurnaroundHours}{" "}
          <span className="text-xs font-bold text-slate-500">
            {isAr ? "ساعة" : "hrs"}
          </span>
        </div>
        <div className="text-[11px] text-slate-500">
          {isAr
            ? "من لحظة التقديم حتى القرار النهائي"
            : "From submission to final decision"}
        </div>
      </div>

      {/* Active Merchandisers & Photos */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500">
          <span>
            {isAr
              ? "المندوبون النشطون والتدقيق المصور"
              : "Active Reps & Audit Photos"}
          </span>
          <Users className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-extrabold text-indigo-800">
            {activeRepsCount}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
            <Camera className="w-3 h-3 text-purple-700" />
            {photoCount} {isAr ? "صورة" : "photos"}
          </span>
        </div>
        <div className="text-[11px] text-slate-500">
          {isAr
            ? "ضمن الفلاتر والنطاق الزمني المحدد"
            : "Within active filters & date window"}
        </div>
      </div>
    </div>
  );
};
