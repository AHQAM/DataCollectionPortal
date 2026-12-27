import React from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import {
  ApprovalStepDefinition,
  ApproverType,
  CustomRole,
  Department,
  EscalationActionType,
  ProcedureField,
  User,
} from "../../../types";
import {
  APPROVER_TYPE_OPTIONS,
  ESCALATION_ACTION_OPTIONS,
} from "./workflowConstants";
import { StepConditionEditor } from "./StepConditionEditor";

interface ApprovalStepsEditorProps {
  lang: "ar" | "en";
  steps: ApprovalStepDefinition[];
  fields?: ProcedureField[];
  departments: Department[];
  roles: CustomRole[];
  users: User[];
  onAddStep: () => void;
  onUpdateStep: (idx: number, patch: Partial<ApprovalStepDefinition>) => void;
  onMoveStep: (idx: number, dir: -1 | 1) => void;
  onRemoveStep: (idx: number) => void;
}

export const ApprovalStepsEditor: React.FC<ApprovalStepsEditorProps> = ({
  lang,
  steps,
  fields = [],
  departments,
  roles,
  users,
  onAddStep,
  onUpdateStep,
  onMoveStep,
  onRemoveStep,
}) => {
  const isAr = lang === "ar";

  return (
    <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-3">
      <div className="flex items-center justify-between">
        <div className="font-extrabold text-purple-950">
          {isAr
            ? `مسار الاعتماد متعدد المراحل (${steps.length})`
            : `Multi-Step Approval Workflow (${steps.length})`}
        </div>
        <button
          type="button"
          onClick={onAddStep}
          className="px-3 py-1.5 rounded-lg bg-purple-700 text-white font-bold inline-flex items-center gap-1 hover:bg-purple-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? "إضافة مرحلة اعتماد" : "Add Approval Step"}</span>
        </button>
      </div>

      {steps.length === 0 ? (
        <div className="text-[11px] text-purple-800 bg-white p-3 rounded-xl border border-purple-100">
          {isAr
            ? "بدون مراحل اعتماد — سيتم اعتماد الطلبات المقدمة تلقائياً (مناسب للبلاغات والتقارير المباشرة)."
            : "No approval steps — submissions will be auto-approved immediately (ideal for direct field reports)."}
        </div>
      ) : (
        <div className="space-y-2.5">
          {steps.map((step, idx) => (
            <div
              key={`step-${idx}`}
              className="bg-white p-3 rounded-xl border border-purple-100 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold text-[11px]">
                  {isAr ? `المرحلة ${idx + 1}` : `Step ${idx + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMoveStep(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveStep(idx, 1)}
                    disabled={idx === steps.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveStep(idx)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Remove step"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  aria-label={
                    isAr
                      ? `اسم المرحلة ${idx + 1} بالعربية`
                      : `Step ${idx + 1} Arabic name`
                  }
                  value={step.nameAr}
                  onChange={(e) =>
                    onUpdateStep(idx, { nameAr: e.target.value })
                  }
                  placeholder={isAr ? "اسم المرحلة (عربي)" : "Step Name AR"}
                  className="h-8 px-2.5 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  aria-label={
                    isAr
                      ? `اسم المرحلة ${idx + 1} بالإنجليزية`
                      : `Step ${idx + 1} English name`
                  }
                  value={step.nameEn}
                  onChange={(e) =>
                    onUpdateStep(idx, { nameEn: e.target.value })
                  }
                  placeholder={isAr ? "اسم المرحلة (إنجليزي)" : "Step Name EN"}
                  className="h-8 px-2.5 rounded-lg border border-slate-300"
                />
                <select
                  aria-label={
                    isAr
                      ? `نوع المعتمد للمرحلة ${idx + 1}`
                      : `Step ${idx + 1} approver type`
                  }
                  value={step.approverType}
                  onChange={(e) =>
                    onUpdateStep(idx, {
                      approverType: e.target.value as ApproverType,
                    })
                  }
                  className="h-8 px-2 rounded-lg border border-slate-300 bg-white font-bold"
                >
                  {APPROVER_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isAr ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                {step.approverType === "DEPARTMENT_HEAD" && (
                  <select
                    aria-label={isAr ? "القسم المعتمد" : "Approver department"}
                    value={step.approverDepartmentId || ""}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        approverDepartmentId: e.target.value || null,
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">
                      {isAr
                        ? "مدير قسم مقدم الطلب تلقائياً"
                        : "Requester's Dept Head (Auto)"}
                    </option>
                    {departments.map((d) => (
                      <option key={d.departmentId} value={d.departmentId}>
                        {isAr ? d.nameAr : d.nameEn || d.nameAr}
                      </option>
                    ))}
                  </select>
                )}

                {step.approverType === "CUSTOM_ROLE" && (
                  <select
                    aria-label={
                      isAr ? "الدور الوظيفي المعتمد" : "Approver custom role"
                    }
                    value={step.approverRoleId || ""}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        approverRoleId: e.target.value || null,
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">
                      {isAr ? "— اختر الدور —" : "— Select Role —"}
                    </option>
                    {roles.map((r) => (
                      <option key={r.roleId} value={r.roleId}>
                        {isAr ? r.nameAr : r.nameEn || r.nameAr}
                      </option>
                    ))}
                  </select>
                )}

                {step.approverType === "SPECIFIC_USER" && (
                  <select
                    aria-label={
                      isAr ? "الموظف المعتمد" : "Specific approver user"
                    }
                    value={step.approverUserId || ""}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        approverUserId: e.target.value || null,
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">
                      {isAr ? "— اختر المعتمد —" : "— Select User —"}
                    </option>
                    {users.map((u) => (
                      <option key={u.userId} value={u.userId}>
                        {isAr
                          ? u.userNameAr || u.username
                          : u.userNameEn || u.userNameAr || u.username}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`step-sla-${idx}`}
                    className="text-[11px] font-bold text-slate-600 shrink-0"
                  >
                    {isAr ? "مهلة SLA (ساعة):" : "SLA (hrs):"}
                  </label>
                  <input
                    id={`step-sla-${idx}`}
                    type="number"
                    min={0}
                    max={720}
                    value={step.slaHours ?? ""}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        slaHours: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    placeholder="24"
                    className="w-20 h-8 px-2 rounded-lg border border-slate-300"
                  />
                </div>

                <label
                  htmlFor={`step-ret-${idx}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer"
                >
                  <input
                    id={`step-ret-${idx}`}
                    type="checkbox"
                    checked={step.allowReturnForEdit}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        allowReturnForEdit: e.target.checked,
                      })
                    }
                    className="rounded border-slate-300 text-purple-700"
                  />
                  <span>
                    {isAr ? "السماح بالإرجاع للتعديل" : "Allow Return"}
                  </span>
                </label>
              </div>

              {/* Configurable SLA Escalation Rule */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 items-center">
                <select
                  aria-label={
                    isAr
                      ? `قاعدة التصعيد للمرحلة ${idx + 1}`
                      : `Step ${idx + 1} escalation rule`
                  }
                  value={step.escalationAction || "NOTIFY_ONLY"}
                  onChange={(e) =>
                    onUpdateStep(idx, {
                      escalationAction: e.target.value as EscalationActionType,
                    })
                  }
                  className="h-8 px-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold"
                >
                  {ESCALATION_ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isAr ? opt.labelAr : opt.labelEn}
                    </option>
                  ))}
                </select>

                {(step.escalationAction || "NOTIFY_ONLY") !== "NOTIFY_ONLY" && (
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`step-esc-hrs-${idx}`}
                      className="text-[11px] font-bold text-slate-500 shrink-0"
                    >
                      {isAr ? "التصعيد بعد (س):" : "Escalate +hrs:"}
                    </label>
                    <input
                      id={`step-esc-hrs-${idx}`}
                      type="number"
                      min={0}
                      max={720}
                      value={step.escalateAfterHours ?? 0}
                      onChange={(e) =>
                        onUpdateStep(idx, {
                          escalateAfterHours: e.target.value
                            ? Number(e.target.value)
                            : 0,
                        })
                      }
                      className="w-16 h-8 px-2 rounded-lg border border-slate-200"
                    />
                  </div>
                )}

                {step.escalationAction === "ESCALATE_TO_USER" && (
                  <select
                    aria-label={
                      isAr ? "الموظف المصعّد إليه" : "Escalation target user"
                    }
                    value={step.escalationUserId || ""}
                    onChange={(e) =>
                      onUpdateStep(idx, {
                        escalationUserId: e.target.value || null,
                      })
                    }
                    className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-[11px]"
                  >
                    <option value="">
                      {isAr ? "— اختر البديل —" : "— Select Escalation User —"}
                    </option>
                    {users.map((u) => (
                      <option key={u.userId} value={u.userId}>
                        {isAr
                          ? u.userNameAr || u.username
                          : u.userNameEn || u.userNameAr || u.username}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Conditional Routing Rule Builder */}
              <StepConditionEditor
                lang={lang}
                stepIdx={idx}
                fields={fields}
                condition={step.condition}
                onChange={(nextCond) =>
                  onUpdateStep(idx, { condition: nextCond })
                }
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
