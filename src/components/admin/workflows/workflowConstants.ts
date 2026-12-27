import {
  ApproverType,
  ConditionOperator,
  EscalationActionType,
  WorkflowActionType,
  WorkflowStatus,
} from "../../../types";

export const WORKFLOW_STATUS_META: Record<
  WorkflowStatus,
  { labelAr: string; labelEn: string; badgeClass: string }
> = {
  PendingApproval: {
    labelAr: "بانتظار الاعتماد",
    labelEn: "Pending Approval",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  ReturnedForEdit: {
    labelAr: "مُرجع للتعديل",
    labelEn: "Returned for Edit",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  Approved: {
    labelAr: "معتمد نهائياً",
    labelEn: "Approved",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  Rejected: {
    labelAr: "مرفوض",
    labelEn: "Rejected",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  Cancelled: {
    labelAr: "ملغي",
    labelEn: "Cancelled",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const WORKFLOW_ACTION_LABELS: Record<
  WorkflowActionType,
  { ar: string; en: string; colorClass: string }
> = {
  SUBMITTED: {
    ar: "تقديم الطلب",
    en: "Submitted",
    colorClass: "text-purple-700",
  },
  APPROVED: { ar: "موافقة", en: "Approved", colorClass: "text-emerald-700" },
  REJECTED: { ar: "رفض", en: "Rejected", colorClass: "text-rose-700" },
  RETURNED: {
    ar: "إرجاع للتعديل",
    en: "Returned for Edit",
    colorClass: "text-sky-700",
  },
  REASSIGNED: {
    ar: "إعادة إسناد",
    en: "Reassigned",
    colorClass: "text-amber-700",
  },
  RESUBMITTED: {
    ar: "إعادة إرسال",
    en: "Resubmitted",
    colorClass: "text-indigo-700",
  },
  ESCALATED: {
    ar: "تصعيد تلقائي (SLA)",
    en: "Auto-Escalated (SLA)",
    colorClass: "text-rose-700",
  },
  AUTO_SKIPPED: {
    ar: "تخطي تلقائي (شرط)",
    en: "Auto-Skipped (Condition)",
    colorClass: "text-slate-500",
  },
  CANCELLED: { ar: "إلغاء", en: "Cancelled", colorClass: "text-slate-600" },
};

export const CONDITION_OPERATOR_OPTIONS: Array<{
  value: ConditionOperator;
  labelAr: string;
  labelEn: string;
}> = [
  { value: "eq", labelAr: "يساوي (=)", labelEn: "Equals (=)" },
  { value: "neq", labelAr: "لا يساوي (≠)", labelEn: "Not Equals (≠)" },
  { value: "gt", labelAr: "أكبر من (>)", labelEn: "Greater Than (>)" },
  {
    value: "gte",
    labelAr: "أكبر أو يساوي (≥)",
    labelEn: "Greater or Equal (≥)",
  },
  { value: "lt", labelAr: "أقل من (<)", labelEn: "Less Than (<)" },
  { value: "lte", labelAr: "أقل أو يساوي (≤)", labelEn: "Less or Equal (≤)" },
  {
    value: "in",
    labelAr: "ضمن القائمة (مفصول بفاصلة)",
    labelEn: "In List (comma-separated)",
  },
  { value: "contains", labelAr: "يحتوي على", labelEn: "Contains" },
];

export const ESCALATION_ACTION_OPTIONS: Array<{
  value: EscalationActionType;
  labelAr: string;
  labelEn: string;
}> = [
  {
    value: "NOTIFY_ONLY",
    labelAr: "تذكير فقط بدون تصعيد",
    labelEn: "Reminder Only (No Escalation)",
  },
  {
    value: "ESCALATE_TO_MANAGER",
    labelAr: "تصعيد لمدير المعتمد المباشر",
    labelEn: "Escalate to Approver's Manager",
  },
  {
    value: "ESCALATE_TO_DEPT_HEAD",
    labelAr: "تصعيد لمدير القسم",
    labelEn: "Escalate to Department Head",
  },
  {
    value: "ESCALATE_TO_USER",
    labelAr: "تصعيد لموظف محدد",
    labelEn: "Escalate to Specific User",
  },
];

export const APPROVER_TYPE_OPTIONS: Array<{
  value: ApproverType;
  labelAr: string;
  labelEn: string;
}> = [
  {
    value: "DIRECT_MANAGER",
    labelAr: "المدير المباشر لمقدم الطلب",
    labelEn: "Requester's Direct Manager",
  },
  {
    value: "DEPARTMENT_HEAD",
    labelAr: "مدير القسم (محدد أو قسم الموظف)",
    labelEn: "Department Head",
  },
  {
    value: "BRANCH_SUPERVISOR",
    labelAr: "مشرف الفرع",
    labelEn: "Branch Supervisor",
  },
  {
    value: "CUSTOM_ROLE",
    labelAr: "أصحاب دور وظيفي مخصص",
    labelEn: "Custom Role Members",
  },
  {
    value: "SPECIFIC_USER",
    labelAr: "موظف محدد بالاسم",
    labelEn: "Specific User",
  },
];

export const PROCEDURE_FIELD_TYPES: Array<{
  value: string;
  labelAr: string;
  labelEn: string;
}> = [
  { value: "text", labelAr: "نص قصير", labelEn: "Short Text" },
  { value: "textarea", labelAr: "نص طويل / تفاصيل", labelEn: "Long Text" },
  { value: "integer", labelAr: "رقم صحيح", labelEn: "Integer" },
  { value: "decimal", labelAr: "رقم عشري", labelEn: "Decimal" },
  { value: "currency", labelAr: "مبلغ مالي", labelEn: "Currency" },
  { value: "date", labelAr: "تاريخ", labelEn: "Date" },
  { value: "yes_no", labelAr: "نعم / لا", labelEn: "Yes / No" },
  { value: "select", labelAr: "قائمة منسدلة", labelEn: "Dropdown Select" },
  { value: "rating", labelAr: "تقييم (1-5)", labelEn: "Rating (1-5)" },
];

export function getSlaInfo(
  slaDueAt: string | null | undefined,
  lang: "ar" | "en",
): { label: string; isOverdue: boolean } | null {
  if (!slaDueAt) return null;
  const dueMs = Date.parse(slaDueAt);
  if (Number.isNaN(dueMs)) return null;
  const diffHours = Math.round((dueMs - Date.now()) / (60 * 60 * 1000));
  if (diffHours < 0) {
    const late = Math.abs(diffHours);
    return {
      isOverdue: true,
      label: lang === "ar" ? `متأخر ${late} ساعة` : `Overdue by ${late}h`,
    };
  }
  return {
    isOverdue: false,
    label:
      lang === "ar" ? `المهلة: ${diffHours} ساعة` : `SLA: ${diffHours}h left`,
  };
}
