import React, { useState, useEffect } from "react";
import { X, Shield, Sparkles } from "lucide-react";
import { CustomRole, RolePermissions, RoleScope } from "../../../types";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_METADATA,
  ROLE_SCOPE_OPTIONS,
  STARTER_ROLE_PRESETS,
  RolePreset,
} from "./orgConstants";

interface RoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  editingRole: CustomRole | null;
  onSave: (payload: {
    isEdit: boolean;
    roleId?: string;
    code: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    scope: RoleScope;
    permissions: RolePermissions;
    isActive: boolean;
  }) => Promise<void>;
}

export const RoleModal: React.FC<RoleModalProps> = ({
  isOpen,
  onClose,
  lang,
  editingRole,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [code, setCode] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [scope, setScope] = useState<RoleScope>("DEPARTMENT");
  const [permissions, setPermissions] = useState<RolePermissions>({
    ...DEFAULT_ROLE_PERMISSIONS,
  });
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRole) {
      setCode(editingRole.code || editingRole.roleId);
      setNameAr(editingRole.nameAr || "");
      setNameEn(editingRole.nameEn || "");
      setDescriptionAr(editingRole.descriptionAr || "");
      setDescriptionEn(editingRole.descriptionEn || "");
      setScope(editingRole.scope || "DEPARTMENT");
      setPermissions({
        ...DEFAULT_ROLE_PERMISSIONS,
        ...(editingRole.permissions || {}),
      });
      setIsActive(editingRole.isActive !== false);
    } else {
      setCode("");
      setNameAr("");
      setNameEn("");
      setDescriptionAr("");
      setDescriptionEn("");
      setScope("DEPARTMENT");
      setPermissions({ ...DEFAULT_ROLE_PERMISSIONS });
      setIsActive(true);
    }
  }, [isOpen, editingRole]);

  if (!isOpen) return null;

  const applyPreset = (preset: RolePreset) => {
    setCode(preset.code);
    setNameAr(preset.nameAr);
    setNameEn(preset.nameEn);
    setScope(preset.scope);
    setPermissions({
      ...DEFAULT_ROLE_PERMISSIONS,
      ...preset.permissions,
    });
  };

  const togglePermission = (key: keyof RolePermissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !nameAr.trim()) return;
    setSaving(true);
    try {
      await onSave({
        isEdit: Boolean(editingRole),
        roleId: editingRole?.roleId,
        code: code.trim().toUpperCase(),
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || nameAr.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim(),
        scope,
        permissions,
        isActive,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-purple-700" />
            <span>
              {editingRole
                ? isAr
                  ? "تعديل الدور الوظيفي"
                  : "Edit Custom Role"
                : isAr
                  ? "إنشاء دور وصلاحيات مخصصة"
                  : "Create Configurable Role"}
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

        {!editingRole && (
          <div className="mb-4 p-3 rounded-xl bg-purple-50/70 border border-purple-100">
            <div className="text-[11px] font-bold text-purple-900 flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? "قوالب سريعة اختيارية (يمكنك تعديلها بحرية):"
                  : "Optional quick-start presets (fully customizable):"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-[11px] font-bold text-purple-800 hover:bg-purple-100 cursor-pointer"
                >
                  {isAr ? preset.nameAr : preset.nameEn}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "رمز الدور (Code) *" : "Role Code *"}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingRole)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="MERCHANDISER, HR_MANAGER..."
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono font-bold uppercase disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "نطاق البيانات (Scope) *" : "Data Visibility Scope *"}
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as RoleScope)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold bg-white"
              >
                {ROLE_SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {isAr ? opt.labelAr : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "اسم الدور (عربي) *" : "Arabic Name *"}
              </label>
              <input
                type="text"
                required
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "اسم الدور (إنجليزي)" : "English Name"}
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "وصف الدور (عربي)" : "Description (AR)"}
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
                {isAr ? "وصف الدور (إنجليزي)" : "Description (EN)"}
              </label>
              <input
                type="text"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <div className="font-extrabold text-slate-800 mb-2">
              {isAr ? "مصفوفة الصلاحيات المخصصة" : "Granular Permission Matrix"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PERMISSION_METADATA.map((perm) => {
                const enabled = Boolean(permissions[perm.key]);
                return (
                  <label
                    key={perm.key}
                    htmlFor={`role-perm-${perm.key}`}
                    aria-label={isAr ? perm.labelAr : perm.labelEn}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      enabled
                        ? "bg-purple-50 border-purple-300"
                        : "bg-slate-50/70 border-slate-200 hover:bg-slate-100/70"
                    }`}
                  >
                    <input
                      id={`role-perm-${perm.key}`}
                      type="checkbox"
                      checked={enabled}
                      onChange={() => togglePermission(perm.key)}
                      className="mt-0.5 rounded border-slate-300 text-purple-700"
                    />
                    <span className="block">
                      <span className="font-bold text-slate-800 block">
                        {isAr ? perm.labelAr : perm.labelEn}
                      </span>
                      <span className="text-[11px] text-slate-500 block">
                        {isAr ? perm.descAr : perm.descEn}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {editingRole && (
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-purple-700"
              />
              <span>{isAr ? "الدور مفعل" : "Role is active"}</span>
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
                  ? "حفظ الدور"
                  : "Save Role"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
