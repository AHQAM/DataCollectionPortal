import React, { useState, useEffect } from "react";
import { X, Building2 } from "lucide-react";
import { Department, User } from "../../../types";

interface DepartmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  editingDepartment: Department | null;
  defaultParentId?: string | null;
  departments: Department[];
  users: User[];
  onSave: (payload: {
    isEdit: boolean;
    departmentId?: string;
    code: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    parentDepartmentId: string | null;
    headUserId: string | null;
    sortOrder: number;
    isActive: boolean;
  }) => Promise<void>;
}

export const DepartmentModal: React.FC<DepartmentModalProps> = ({
  isOpen,
  onClose,
  lang,
  editingDepartment,
  defaultParentId = null,
  departments,
  users,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [code, setCode] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [parentDepartmentId, setParentDepartmentId] = useState<string>("");
  const [headUserId, setHeadUserId] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingDepartment) {
      setCode(editingDepartment.code || editingDepartment.departmentId);
      setNameAr(editingDepartment.nameAr || "");
      setNameEn(editingDepartment.nameEn || "");
      setDescriptionAr(editingDepartment.descriptionAr || "");
      setDescriptionEn(editingDepartment.descriptionEn || "");
      setParentDepartmentId(editingDepartment.parentDepartmentId || "");
      setHeadUserId(editingDepartment.headUserId || "");
      setSortOrder(editingDepartment.sortOrder ?? 0);
      setIsActive(editingDepartment.isActive !== false);
    } else {
      setCode("");
      setNameAr("");
      setNameEn("");
      setDescriptionAr("");
      setDescriptionEn("");
      setParentDepartmentId(defaultParentId || "");
      setHeadUserId("");
      setSortOrder(departments.length);
      setIsActive(true);
    }
  }, [isOpen, editingDepartment, defaultParentId, departments.length]);

  if (!isOpen) return null;

  const parentCandidates = departments.filter(
    (d) =>
      !editingDepartment || d.departmentId !== editingDepartment.departmentId,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !nameAr.trim()) return;
    setSaving(true);
    try {
      await onSave({
        isEdit: Boolean(editingDepartment),
        departmentId: editingDepartment?.departmentId,
        code: code.trim().toUpperCase(),
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || nameAr.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim(),
        parentDepartmentId: parentDepartmentId || null,
        headUserId: headUserId || null,
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
        isActive,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-purple-700" />
            <span>
              {editingDepartment
                ? isAr
                  ? "تعديل القسم"
                  : "Edit Department"
                : isAr
                  ? "إضافة قسم / إدارة جديدة"
                  : "Add Department / Division"}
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

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "رمز القسم (Code) *" : "Department Code *"}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingDepartment)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="HR, SALES, MERCH..."
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono font-bold uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "ترتيب العرض" : "Sort Order"}
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "اسم القسم (عربي) *" : "Arabic Name *"}
              </label>
              <input
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder={
                  isAr ? "مثال: الموارد البشرية" : "e.g. الموارد البشرية"
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "اسم القسم (إنجليزي)" : "English Name"}
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Human Resources"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "يتبع للقسم (القسم الأب)" : "Parent Department"}
              </label>
              <select
                value={parentDepartmentId}
                onChange={(e) => setParentDepartmentId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-medium bg-white"
              >
                <option value="">
                  {isAr
                    ? "— قسم رئيسي (المستوى الأعلى) —"
                    : "— Top-Level Department —"}
                </option>
                {parentCandidates.map((d) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {d.code} — {isAr ? d.nameAr : d.nameEn || d.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr
                  ? "مدير القسم (للاعتمادات)"
                  : "Department Head (Approver)"}
              </label>
              <select
                value={headUserId}
                onChange={(e) => setHeadUserId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-medium bg-white"
              >
                <option value="">
                  {isAr ? "— غير محدد —" : "— Unassigned —"}
                </option>
                {users
                  .filter((u) => u.isActive !== false)
                  .map((u) => (
                    <option key={u.userId} value={u.userId}>
                      {isAr
                        ? u.userNameAr || u.username
                        : u.userNameEn || u.userNameAr || u.username}{" "}
                      ({u.role})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "وصف مختصر (عربي)" : "Description (AR)"}
              </label>
              <input
                type="text"
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "وصف مختصر (إنجليزي)" : "Description (EN)"}
              </label>
              <input
                type="text"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          {editingDepartment && (
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-purple-700"
              />
              <span>{isAr ? "القسم نشط ومفعل" : "Department is active"}</span>
            </label>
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
                  ? "حفظ القسم"
                  : "Save Department"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
