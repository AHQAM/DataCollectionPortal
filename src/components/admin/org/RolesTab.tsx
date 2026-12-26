import React, { useMemo } from "react";
import { Shield, Plus, Edit2, Trash2, Users } from "lucide-react";
import { CustomRole, User } from "../../../types";
import { PERMISSION_METADATA, ROLE_SCOPE_OPTIONS } from "./orgConstants";

interface RolesTabProps {
  lang: "ar" | "en";
  roles: CustomRole[];
  users: User[];
  searchQuery: string;
  onAdd: () => void;
  onEdit: (role: CustomRole) => void;
  onDelete: (role: CustomRole) => void;
}

export const RolesTab: React.FC<RolesTabProps> = ({
  lang,
  roles,
  users,
  searchQuery,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const isAr = lang === "ar";

  const roleUsageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((u) => {
      (u.customRoleIds || []).forEach((rId) => {
        counts.set(rId, (counts.get(rId) || 0) + 1);
      });
    });
    return counts;
  }, [users]);

  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.nameAr.toLowerCase().includes(q) ||
        (r.nameEn || "").toLowerCase().includes(q),
    );
  }, [roles, searchQuery]);

  const scopeLabel = (scope: string) => {
    const found = ROLE_SCOPE_OPTIONS.find((o) => o.value === scope);
    if (!found) return scope;
    return isAr ? found.labelAr : found.labelEn;
  };

  if (filteredRoles.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <Shield className="w-10 h-10 text-purple-300 mx-auto" />
        <h3 className="font-extrabold text-sm text-slate-800">
          {isAr ? "لا توجد أدوار مخصصة بعد" : "No custom roles configured yet"}
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {isAr
            ? "أنشئ أدواراً قابلة للتخصيص بالكامل (مثل: مدير موارد بشرية، ميرشندايزر، معتمد طلبات، محلل BI) وحدد نطاق البيانات والصلاحيات بدقة."
            : "Create fully configurable roles (e.g., HR Manager, Merchandiser, Approver, BI Analyst) with custom data scopes and granular permissions."}
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? "إنشاء أول دور" : "Create First Role"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {filteredRoles.map((role) => {
        const activePerms = PERMISSION_METADATA.filter(
          (p) => role.permissions?.[p.key],
        );
        const count = roleUsageCounts.get(role.roleId) || 0;

        return (
          <div
            key={role.roleId}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-sm text-slate-900">
                      {isAr ? role.nameAr : role.nameEn || role.nameAr}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                      {role.code}
                    </span>
                  </div>
                  {(role.descriptionAr || role.descriptionEn) && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      {isAr
                        ? role.descriptionAr || role.descriptionEn
                        : role.descriptionEn || role.descriptionAr}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEdit(role)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-purple-700 hover:bg-purple-50 cursor-pointer"
                    title={isAr ? "تعديل" : "Edit"}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {!role.isSystem && (
                    <button
                      type="button"
                      onClick={() => onDelete(role)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title={isAr ? "حذف" : "Delete"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                  {scopeLabel(role.scope)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {count} {isAr ? "موظف" : "assigned"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold ${
                    role.isActive !== false
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {role.isActive !== false
                    ? isAr
                      ? "نشط"
                      : "Active"
                    : isAr
                      ? "معطل"
                      : "Inactive"}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {activePerms.map((p) => (
                  <span
                    key={p.key}
                    className="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-800 border border-purple-100 text-[10px] font-bold"
                  >
                    {isAr ? p.labelAr : p.labelEn}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
