import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, ArrowUp, ArrowDown, Layers } from "lucide-react";
import {
  ApprovalStepDefinition,
  ApproverType,
  CustomRole,
  Department,
  ProcedureDefinition,
  ProcedureField,
  User,
} from "../../../types";
import {
  APPROVER_TYPE_OPTIONS,
  PROCEDURE_FIELD_TYPES,
} from "./workflowConstants";

interface ProcedureBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  editingProcedure: ProcedureDefinition | null;
  departments: Department[];
  roles: CustomRole[];
  users: User[];
  onSave: (payload: {
    procedureId?: string;
    code: string;
    departmentId: string | null;
    category: string;
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    fields: ProcedureField[];
    approvalSteps: ApprovalStepDefinition[];
  }) => Promise<void>;
}

export const ProcedureBuilderModal: React.FC<ProcedureBuilderModalProps> = ({
  isOpen,
  onClose,
  lang,
  editingProcedure,
  departments,
  roles,
  users,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [code, setCode] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [category, setCategory] = useState("General");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [fields, setFields] = useState<ProcedureField[]>([]);
  const [approvalSteps, setApprovalSteps] = useState<ApprovalStepDefinition[]>(
    [],
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProcedure) {
      setCode(editingProcedure.code || editingProcedure.procedureId);
      setDepartmentId(editingProcedure.departmentId || "");
      setCategory(editingProcedure.category || "General");
      setTitleAr(editingProcedure.titleAr || "");
      setTitleEn(editingProcedure.titleEn || "");
      setDescriptionAr(editingProcedure.descriptionAr || "");
      setDescriptionEn(editingProcedure.descriptionEn || "");
      setFields(editingProcedure.fields || []);
      setApprovalSteps(editingProcedure.approvalSteps || []);
    } else {
      setCode("");
      setDepartmentId("");
      setCategory("General");
      setTitleAr("");
      setTitleEn("");
      setDescriptionAr("");
      setDescriptionEn("");
      setFields([
        {
          fieldKey: "details",
          labelAr: "تفاصيل الطلب",
          labelEn: "Request Details",
          fieldType: "textarea",
          isRequired: true,
          sortOrder: 0,
        },
      ]);
      setApprovalSteps([
        {
          stepOrder: 1,
          nameAr: "اعتماد المدير المباشر",
          nameEn: "Direct Manager Approval",
          approverType: "DIRECT_MANAGER",
          approverUserId: null,
          approverDepartmentId: null,
          approverRoleId: null,
          slaHours: 24,
          allowReturnForEdit: true,
          requireCommentOnReject: true,
        },
      ]);
    }
  }, [isOpen, editingProcedure]);

  if (!isOpen) return null;

  const addField = () => {
    const idx = fields.length + 1;
    setFields((prev) => [
      ...prev,
      {
        fieldKey: `field_${idx}`,
        labelAr: `حقل ${idx}`,
        labelEn: `Field ${idx}`,
        fieldType: "text",
        isRequired: false,
        sortOrder: idx - 1,
      },
    ]);
  };

  const updateField = (idx: number, patch: Partial<ProcedureField>) => {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    );
  };

  const removeField = (idx: number) => {
    setFields((prev) =>
      prev.filter((_, i) => i !== idx).map((f, i) => ({ ...f, sortOrder: i })),
    );
  };

  const addStep = () => {
    const idx = approvalSteps.length + 1;
    setApprovalSteps((prev) => [
      ...prev,
      {
        stepOrder: idx,
        nameAr: `مرحلة الاعتماد ${idx}`,
        nameEn: `Approval Step ${idx}`,
        approverType: "DEPARTMENT_HEAD",
        approverUserId: null,
        approverDepartmentId: null,
        approverRoleId: null,
        slaHours: 24,
        allowReturnForEdit: true,
        requireCommentOnReject: true,
      },
    ]);
  };

  const updateStep = (idx: number, patch: Partial<ApprovalStepDefinition>) => {
    setApprovalSteps((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    );
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= approvalSteps.length) return;
    const copy = [...approvalSteps];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setApprovalSteps(copy.map((s, i) => ({ ...s, stepOrder: i + 1 })));
  };

  const removeStep = (idx: number) => {
    setApprovalSteps((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, stepOrder: i + 1 })),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !titleAr.trim()) return;
    setSaving(true);
    try {
      await onSave({
        procedureId: editingProcedure?.procedureId,
        code: code.trim().toUpperCase(),
        departmentId: departmentId || null,
        category: category.trim() || "General",
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim() || titleAr.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim(),
        fields,
        approvalSteps,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-3xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-700" />
            <span>
              {editingProcedure
                ? isAr
                  ? "تعديل الإجراء ومسار الاعتماد"
                  : "Edit Procedure & Approval Workflow"
                : isAr
                  ? "بناء إجراء داخلي جديد"
                  : "Create Configurable Procedure"}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          {/* Section 1: Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="proc-code"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "رمز الإجراء *" : "Procedure Code *"}
              </label>
              <input
                id="proc-code"
                type="text"
                required
                disabled={Boolean(editingProcedure)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="HR-LEAVE, OPS-REQ..."
                className="w-full h-9 px-3 rounded-xl border border-slate-300 font-mono font-bold uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="proc-dept"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "القسم المالك" : "Owner Department"}
              </label>
              <select
                id="proc-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">
                  {isAr ? "— عام لكافة الشركة —" : "— Company-Wide —"}
                </option>
                {departments.map((d) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {isAr ? d.nameAr : d.nameEn || d.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="proc-cat"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "التصنيف" : "Category"}
              </label>
              <input
                id="proc-cat"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="HR / Sales / IT / Merchandising"
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="proc-title-ar"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "عنوان الإجراء (عربي) *" : "Title (AR) *"}
              </label>
              <input
                id="proc-title-ar"
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder={isAr ? "مثال: طلب إجازة سنوية" : "e.g. طلب إجازة"}
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label
                htmlFor="proc-title-en"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "عنوان الإجراء (إنجليزي)" : "Title (EN)"}
              </label>
              <input
                id="proc-title-en"
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Annual Leave Request"
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="proc-desc-ar"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "الوصف (عربي)" : "Description (AR)"}
              </label>
              <input
                id="proc-desc-ar"
                type="text"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label
                htmlFor="proc-desc-en"
                className="block font-bold text-slate-700 mb-1"
              >
                {isAr ? "الوصف (إنجليزي)" : "Description (EN)"}
              </label>
              <input
                id="proc-desc-en"
                type="text"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          {/* Section 2: Dynamic Form Fields */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-slate-800">
                {isAr
                  ? `حقول النموذج الديناميكي (${fields.length})`
                  : `Dynamic Form Fields (${fields.length})`}
              </div>
              <button
                type="button"
                onClick={addField}
                className="px-3 py-1.5 rounded-lg bg-purple-700 text-white font-bold inline-flex items-center gap-1 hover:bg-purple-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? "إضافة حقل" : "Add Field"}</span>
              </button>
            </div>

            <div className="space-y-2">
              {fields.map((field, idx) => (
                <div
                  key={`${field.fieldKey}-${idx}`}
                  className="bg-white p-3 rounded-xl border border-slate-200 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={field.fieldKey}
                      onChange={(e) =>
                        updateField(idx, { fieldKey: e.target.value })
                      }
                      placeholder="field_key"
                      className="h-8 px-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                    />
                    <input
                      type="text"
                      value={field.labelAr}
                      onChange={(e) =>
                        updateField(idx, { labelAr: e.target.value })
                      }
                      placeholder={isAr ? "التسمية (عربي)" : "Label AR"}
                      className="h-8 px-2.5 rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      value={field.labelEn}
                      onChange={(e) =>
                        updateField(idx, { labelEn: e.target.value })
                      }
                      placeholder={isAr ? "التسمية (إنجليزي)" : "Label EN"}
                      className="h-8 px-2.5 rounded-lg border border-slate-300"
                    />
                    <div className="flex items-center gap-1.5">
                      <select
                        value={field.fieldType}
                        onChange={(e) =>
                          updateField(idx, { fieldType: e.target.value })
                        }
                        className="flex-1 h-8 px-2 rounded-lg border border-slate-300 bg-white"
                      >
                        {PROCEDURE_FIELD_TYPES.map((ft) => (
                          <option key={ft.value} value={ft.value}>
                            {isAr ? ft.labelAr : ft.labelEn}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeField(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label={isAr ? "حذف الحقل" : "Remove field"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`field-req-${idx}`}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer"
                    >
                      <input
                        id={`field-req-${idx}`}
                        type="checkbox"
                        checked={field.isRequired}
                        onChange={(e) =>
                          updateField(idx, { isRequired: e.target.checked })
                        }
                        className="rounded border-slate-300 text-purple-700"
                      />
                      <span>{isAr ? "حقل إلزامي" : "Required"}</span>
                    </label>

                    {field.fieldType === "select" && (
                      <input
                        type="text"
                        value={(field.options || [])
                          .map((o) => o.labelAr)
                          .join(", ")}
                        onChange={(e) => {
                          const opts = e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((label, oIdx) => ({
                              id: `opt_${oIdx}`,
                              labelAr: label,
                              labelEn: label,
                              value: label,
                            }));
                          updateField(idx, { options: opts });
                        }}
                        placeholder={
                          isAr
                            ? "خيارات مفصولة بفاصلة: خيار 1, خيار 2"
                            : "Comma-separated options: Opt 1, Opt 2"
                        }
                        className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-slate-300 text-[11px]"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Multi-Step Approval Chain */}
          <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-purple-950">
                {isAr
                  ? `مسار الاعتماد متعدد المراحل (${approvalSteps.length})`
                  : `Multi-Step Approval Workflow (${approvalSteps.length})`}
              </div>
              <button
                type="button"
                onClick={addStep}
                className="px-3 py-1.5 rounded-lg bg-purple-700 text-white font-bold inline-flex items-center gap-1 hover:bg-purple-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? "إضافة مرحلة اعتماد" : "Add Approval Step"}</span>
              </button>
            </div>

            {approvalSteps.length === 0 ? (
              <div className="text-[11px] text-purple-800 bg-white p-3 rounded-xl border border-purple-100">
                {isAr
                  ? "بدون مراحل اعتماد — سيتم اعتماد الطلبات المقدمة تلقائياً (مناسب للبلاغات والتقارير المباشرة)."
                  : "No approval steps — submissions will be auto-approved immediately (ideal for direct field reports)."}
              </div>
            ) : (
              <div className="space-y-2.5">
                {approvalSteps.map((step, idx) => (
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
                          onClick={() => moveStep(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          disabled={idx === approvalSteps.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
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
                        value={step.nameAr}
                        onChange={(e) =>
                          updateStep(idx, { nameAr: e.target.value })
                        }
                        placeholder={
                          isAr ? "اسم المرحلة (عربي)" : "Step Name AR"
                        }
                        className="h-8 px-2.5 rounded-lg border border-slate-300"
                      />
                      <input
                        type="text"
                        value={step.nameEn}
                        onChange={(e) =>
                          updateStep(idx, { nameEn: e.target.value })
                        }
                        placeholder={
                          isAr ? "اسم المرحلة (إنجليزي)" : "Step Name EN"
                        }
                        className="h-8 px-2.5 rounded-lg border border-slate-300"
                      />
                      <select
                        value={step.approverType}
                        onChange={(e) =>
                          updateStep(idx, {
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
                          value={step.approverDepartmentId || ""}
                          onChange={(e) =>
                            updateStep(idx, {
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
                          value={step.approverRoleId || ""}
                          onChange={(e) =>
                            updateStep(idx, {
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
                          value={step.approverUserId || ""}
                          onChange={(e) =>
                            updateStep(idx, {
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
                        <span className="text-[11px] font-bold text-slate-600 shrink-0">
                          {isAr ? "مهلة SLA (ساعة):" : "SLA (hrs):"}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={720}
                          value={step.slaHours ?? ""}
                          onChange={(e) =>
                            updateStep(idx, {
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
                            updateStep(idx, {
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
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-purple-700 text-white font-bold hover:bg-purple-800 disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? isAr
                  ? "جاري الحفظ..."
                  : "Saving..."
                : isAr
                  ? "حفظ الإجراء"
                  : "Save Procedure"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
