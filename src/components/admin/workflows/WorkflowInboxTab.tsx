import React, { useMemo } from "react";
import {
  Clock,
  Eye,
  Edit3,
  Inbox,
  CheckCircle2,
  AlertTriangle,
  User as UserIcon,
} from "lucide-react";
import { Department, WorkflowInstance, WorkflowStatus } from "../../../types";
import { getSlaInfo, WORKFLOW_STATUS_META } from "./workflowConstants";

interface WorkflowInboxTabProps {
  lang: "ar" | "en";
  mode: "inbox" | "my_requests" | "all";
  instances: WorkflowInstance[];
  departments: Department[];
  currentUserId: string;
  searchQuery: string;
  statusFilter: WorkflowStatus | "ALL";
  onStatusFilterChange: (status: WorkflowStatus | "ALL") => void;
  onSelectInstance: (instance: WorkflowInstance) => void;
  onResubmitInstance: (instance: WorkflowInstance) => void;
}

const STATUS_OPTIONS: Array<{
  value: WorkflowStatus | "ALL";
  ar: string;
  en: string;
}> = [
  { value: "ALL", ar: "الكل", en: "All" },
  { value: "PendingApproval", ar: "بانتظار الاعتماد", en: "Pending" },
  { value: "ReturnedForEdit", ar: "مُرجع للتعديل", en: "Returned" },
  { value: "Approved", ar: "معتمد", en: "Approved" },
  { value: "Rejected", ar: "مرفوض", en: "Rejected" },
  { value: "Cancelled", ar: "ملغي", en: "Cancelled" },
];

export const WorkflowInboxTab: React.FC<WorkflowInboxTabProps> = ({
  lang,
  mode,
  instances,
  departments,
  currentUserId,
  searchQuery,
  statusFilter,
  onStatusFilterChange,
  onSelectInstance,
  onResubmitInstance,
}) => {
  const isAr = lang === "ar";

  const deptMap = useMemo(() => {
    const map = new Map<string, Department>();
    departments.forEach((d) => map.set(d.departmentId, d));
    return map;
  }, [departments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return instances.filter((inst) => {
      if (
        mode !== "inbox" &&
        statusFilter !== "ALL" &&
        inst.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        inst.referenceNo.toLowerCase().includes(q) ||
        inst.procedureCode.toLowerCase().includes(q) ||
        inst.procedureTitleAr.toLowerCase().includes(q) ||
        inst.procedureTitleEn.toLowerCase().includes(q) ||
        inst.requesterNameAr.toLowerCase().includes(q) ||
        inst.requesterNameEn.toLowerCase().includes(q)
      );
    });
  }, [instances, mode, statusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {mode !== "inbox" && (
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onStatusFilterChange(opt.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? "bg-purple-900 text-white border-purple-900 shadow-xs"
                    : "bg-white text-slate-600 border-slate-200 hover:border-purple-300"
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2.5">
          {mode === "inbox" ? (
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
          ) : (
            <Inbox className="w-10 h-10 text-slate-300 mx-auto" />
          )}
          <h3 className="font-extrabold text-sm text-slate-800">
            {mode === "inbox"
              ? isAr
                ? "صندوق الاعتمادات فارغ — لا توجد طلبات بانتظار قرارك"
                : "Approvals inbox is clear — nothing awaiting your decision"
              : isAr
                ? "لا توجد طلبات مطابقة للبحث"
                : "No workflow requests match your filter"}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {mode === "inbox"
              ? isAr
                ? "ستظهر هنا تلقائياً جميع الطلبات الموجهة إليك وفق التسلسل الإداري أو دورك الوظيفي."
                : "Requests routed to you by manager hierarchy, department head, or custom role will appear here automatically."
              : isAr
                ? "يمكنك تقديم طلب جديد من تبويب كتالوج الإجراءات."
                : "Submit a new internal request from the Procedure Catalog tab."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inst) => {
            const statusMeta = WORKFLOW_STATUS_META[inst.status];
            const totalSteps = inst.approvalStepsSnapshot.length;
            const currentStep =
              totalSteps > 0 && inst.currentStepIndex < totalSteps
                ? inst.approvalStepsSnapshot[inst.currentStepIndex]
                : null;
            const sla =
              inst.status === "PendingApproval"
                ? getSlaInfo(inst.slaDueAt, lang)
                : null;
            const dept = inst.departmentId
              ? deptMap.get(inst.departmentId)
              : undefined;
            const canResubmit =
              inst.status === "ReturnedForEdit" &&
              inst.requesterId === currentUserId;

            return (
              <div
                key={inst.instanceId}
                className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-purple-300 transition-all shadow-2xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-purple-900 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-lg">
                        {inst.referenceNo}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                      >
                        {isAr ? statusMeta.labelAr : statusMeta.labelEn}
                      </span>
                      {sla && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                            sla.isOverdue
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          {sla.isOverdue ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {sla.label}
                        </span>
                      )}
                      {Boolean(
                        inst.escalationCount && inst.escalationCount > 0,
                      ) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                          {isAr ? "تم التصعيد" : "Escalated"}
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-sm text-slate-900 truncate">
                      {isAr
                        ? inst.procedureTitleAr
                        : inst.procedureTitleEn || inst.procedureTitleAr}
                    </h4>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                        {isAr
                          ? inst.requesterNameAr
                          : inst.requesterNameEn || inst.requesterNameAr}
                      </span>
                      {dept && (
                        <span>
                          {isAr ? dept.nameAr : dept.nameEn || dept.nameAr}
                        </span>
                      )}
                      {currentStep && inst.status === "PendingApproval" && (
                        <span className="font-bold text-purple-800">
                          {isAr
                            ? `المرحلة ${inst.currentStepIndex + 1}/${totalSteps}: ${currentStep.nameAr}`
                            : `Step ${inst.currentStepIndex + 1}/${totalSteps}: ${currentStep.nameEn || currentStep.nameAr}`}
                        </span>
                      )}
                      <span>
                        {new Date(inst.submittedAt).toLocaleDateString(
                          isAr ? "ar-SA" : "en-US",
                          { year: "numeric", month: "short", day: "numeric" },
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canResubmit && (
                      <button
                        type="button"
                        onClick={() => onResubmitInstance(inst)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>
                          {isAr ? "تعديل وإعادة إرسال" : "Edit & Resubmit"}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectInstance(inst)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                        mode === "inbox"
                          ? "bg-purple-900 hover:bg-purple-950 text-white"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {mode === "inbox"
                          ? isAr
                            ? "مراجعة واعتماد"
                            : "Review & Act"
                          : isAr
                            ? "التفاصيل"
                            : "Details"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
