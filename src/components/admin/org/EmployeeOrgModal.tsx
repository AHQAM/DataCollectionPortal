import React, { useState, useEffect } from "react";
import { X, GitBranch } from "lucide-react";
import { CustomRole, Department, User } from "../../../types";

interface EmployeeOrgModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: "ar" | "en";
  employee: User | null;
  departments: Department[];
  roles: CustomRole[];
  users: User[];
  onSave: (payload: {
    targetUserId: string;
    departmentId: string | null;
    managerId: string | null;
    jobTitleAr: string | null;
    jobTitleEn: string | null;
    customRoleIds: string[];
  }) => Promise<void>;
}

export const EmployeeOrgModal: React.FC<EmployeeOrgModalProps> = ({
  isOpen,
  onClose,
  lang,
  employee,
  departments,
  roles,
  users,
  onSave,
}) => {
  const isAr = lang === "ar";
  const [departmentId, setDepartmentId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [jobTitleAr, setJobTitleAr] = useState("");
  const [jobTitleEn, setJobTitleEn] = useState("");
  const [customRoleIds, setCustomRoleIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !employee) return;
    setDepartmentId(employee.departmentId || "");
    setManagerId(employee.managerId || "");
    setJobTitleAr(employee.jobTitleAr || "");
    setJobTitleEn(employee.jobTitleEn || "");
    setCustomRoleIds(employee.customRoleIds || []);
  }, [isOpen, employee]);

  if (!isOpen || !employee) return null;

  const managerCandidates = users.filter(
    (u) => u.userId !== employee.userId && u.isActive !== false,
  );

  const toggleRole = (roleId: string) => {
    setCustomRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        targetUserId: employee.userId,
        departmentId: departmentId || null,
        managerId: managerId || null,
        jobTitleAr: jobTitleAr.trim() || null,
        jobTitleEn: jobTitleEn.trim() || null,
        customRoleIds,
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
            <GitBranch className="w-4 h-4 text-purple-700" />
            <span>
              {isAr
                ? `التكليف التنظيمي — ${employee.userNameAr}`
                : `Org & Hierarchy — ${employee.userNameEn || employee.userNameAr}`}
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "القسم / الإدارة" : "Department"}
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-medium"
              >
                <option value="">
                  {isAr ? "— غير محدد —" : "— Unassigned —"}
                </option>
                {departments
                  .filter((d) => d.isActive !== false)
                  .map((d) => (
                    <option key={d.departmentId} value={d.departmentId}>
                      {d.code} — {isAr ? d.nameAr : d.nameEn || d.nameAr}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "المدير المباشر (التسلسل الإداري)" : "Direct Manager"}
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-medium"
              >
                <option value="">
                  {isAr
                    ? "— مستوى قيادي (بلا مدير مباشر) —"
                    : "— Top Level (No Manager) —"}
                </option>
                {managerCandidates.map((u) => (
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "المسمى الوظيفي (عربي)" : "Job Title (AR)"}
              </label>
              <input
                type="text"
                value={jobTitleAr}
                onChange={(e) => setJobTitleAr(e.target.value)}
                placeholder={
                  isAr ? "مثال: مشرف ميرشندايزر" : "e.g. مشرف ميرشندايزر"
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isAr ? "المسمى الوظيفي (إنجليزي)" : "Job Title (EN)"}
              </label>
              <input
                type="text"
                value={jobTitleEn}
                onChange={(e) => setJobTitleEn(e.target.value)}
                placeholder="e.g. Merchandising Supervisor"
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <div className="font-bold text-slate-700 mb-2">
              {isAr
                ? "الأدوار والصلاحيات المخصصة المسندة للموظف"
                : "Assigned Configurable Roles"}
            </div>
            {roles.length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500">
                {isAr
                  ? "لا توجد أدوار مخصصة بعد. أنشئ أدواراً من تبويب «الأدوار والصلاحيات» أولاً."
                  : "No custom roles created yet. Create roles from the Custom Roles tab first."}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {roles
                  .filter((r) => r.isActive !== false)
                  .map((r) => {
                    const checked = customRoleIds.includes(r.roleId);
                    return (
                      <label
                        key={r.roleId}
                        htmlFor={`emp-role-${r.roleId}`}
                        aria-label={isAr ? r.nameAr : r.nameEn || r.nameAr}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${
                          checked
                            ? "bg-purple-50 border-purple-300"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <input
                          id={`emp-role-${r.roleId}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRole(r.roleId)}
                          className="rounded border-slate-300 text-purple-700"
                        />
                        <span className="min-w-0 block">
                          <span className="font-bold text-slate-800 truncate block">
                            {isAr ? r.nameAr : r.nameEn || r.nameAr}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {r.code} · {r.scope}
                          </span>
                        </span>
                      </label>
                    );
                  })}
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
                  ? "حفظ التعيين"
                  : "Save Assignment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
