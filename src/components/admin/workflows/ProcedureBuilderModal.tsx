import React, { useState, useEffect } from "react";
import { X, Layers, Shield } from "lucide-react";
import {
  ApprovalStepDefinition,
  CustomRole,
  Department,
  ProcedureDefinition,
  ProcedureField,
  ProcedureVisibility,
  User,
} from "../../../types";
import { ProcedureFieldsEditor } from "./ProcedureFieldsEditor";
import { ApprovalStepsEditor } from "./ApprovalStepsEditor";
import { ProcedureTemplate } from "./procedureTemplates";

interface ProcedureBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  editingProcedure: ProcedureDefinition | null;
  initialTemplate?: ProcedureTemplate | null;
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
    visibility: ProcedureVisibility;
  }) => Promise<void>;
}

export const ProcedureBuilderModal: React.FC<ProcedureBuilderModalProps> = ({
  isOpen,
  onClose,
  lang,
  editingProcedure,
  initialTemplate = null,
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
  const [visibleDepartmentIds, setVisibleDepartmentIds] = useState<string[]>(
    [],
  );
  const [visibleRoleIds, setVisibleRoleIds] = useState<string[]>([]);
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
      setVisibleDepartmentIds(editingProcedure.visibility?.departmentIds || []);
      setVisibleRoleIds(editingProcedure.visibility?.roleIds || []);
    } else if (initialTemplate) {
      setCode(initialTemplate.code);
      setDepartmentId("");
      setCategory(initialTemplate.category);
      setTitleAr(initialTemplate.titleAr);
      setTitleEn(initialTemplate.titleEn);
      setDescriptionAr(initialTemplate.descriptionAr);
      setDescriptionEn(initialTemplate.descriptionEn);
      setFields(initialTemplate.fields.map((f) => ({ ...f })));
      setApprovalSteps(initialTemplate.approvalSteps.map((s) => ({ ...s })));
      setVisibleDepartmentIds([]);
      setVisibleRoleIds([]);
    } else {
      setCode("");
      setDepartmentId("");
      setCategory("General");
      setTitleAr("");
      setTitleEn("");
      setDescriptionAr("");
      setDescriptionEn("");
      setVisibleDepartmentIds([]);
      setVisibleRoleIds([]);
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
  }, [isOpen, editingProcedure, initialTemplate]);

  if (!isOpen) return null;

  const toggleId = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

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
        visibility: {
          departmentIds: visibleDepartmentIds,
          branchIds: editingProcedure?.visibility?.branchIds || [],
          roleIds: visibleRoleIds,
        },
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
            aria-label={isAr ? "إغلاق" : "Close"}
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
          <ProcedureFieldsEditor
            lang={lang}
            fields={fields}
            onAddField={addField}
            onUpdateField={updateField}
            onRemoveField={removeField}
          />

          {/* Section 3: Multi-Step Approval Chain */}
          <ApprovalStepsEditor
            lang={lang}
            steps={approvalSteps}
            fields={fields}
            departments={departments}
            roles={roles}
            users={users}
            onAddStep={addStep}
            onUpdateStep={updateStep}
            onMoveStep={moveStep}
            onRemoveStep={removeStep}
          />

          {/* Section 4: Configurable Visibility Scope */}
          {(departments.length > 0 || roles.length > 0) && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-purple-700" />
                <span>
                  {isAr
                    ? "نطاق الظهور والتقديم (اتركه فارغاً لإتاحته لجميع الموظفين)"
                    : "Visibility & Submission Scope (leave empty for all employees)"}
                </span>
              </div>

              {departments.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? "الأقسام المسموح لها:" : "Allowed Departments:"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {departments
                      .filter((d) => d.isActive)
                      .map((d) => {
                        const selected = visibleDepartmentIds.includes(
                          d.departmentId,
                        );
                        return (
                          <button
                            key={d.departmentId}
                            type="button"
                            onClick={() =>
                              setVisibleDepartmentIds((prev) =>
                                toggleId(prev, d.departmentId),
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              selected
                                ? "bg-purple-900 text-white border-purple-900"
                                : "bg-white text-slate-600 border-slate-200 hover:border-purple-300"
                            }`}
                          >
                            {isAr ? d.nameAr : d.nameEn || d.nameAr}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {roles.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isAr ? "الأدوار المسموح لها:" : "Allowed Custom Roles:"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roles
                      .filter((r) => r.isActive)
                      .map((r) => {
                        const selected = visibleRoleIds.includes(r.roleId);
                        return (
                          <button
                            key={r.roleId}
                            type="button"
                            onClick={() =>
                              setVisibleRoleIds((prev) =>
                                toggleId(prev, r.roleId),
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              selected
                                ? "bg-purple-900 text-white border-purple-900"
                                : "bg-white text-slate-600 border-slate-200 hover:border-purple-300"
                            }`}
                          >
                            {isAr ? r.nameAr : r.nameEn || r.nameAr}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}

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
