import React, { useMemo } from "react";
import {
  GitBranch,
  Settings2,
  Building2,
  Shield,
  User as UserIcon,
} from "lucide-react";
import { CustomRole, Department, User } from "../../../types";

interface OrgHierarchyTabProps {
  lang: "ar" | "en";
  users: User[];
  departments: Department[];
  roles: CustomRole[];
  searchQuery: string;
  departmentFilter: string;
  onConfigureEmployee: (user: User) => void;
}

interface HierarchyRow {
  user: User;
  depth: number;
  directReportsCount: number;
}

export const OrgHierarchyTab: React.FC<OrgHierarchyTabProps> = ({
  lang,
  users,
  departments,
  roles,
  searchQuery,
  departmentFilter,
  onConfigureEmployee,
}) => {
  const isAr = lang === "ar";

  const deptMap = useMemo(() => {
    const m = new Map<string, Department>();
    departments.forEach((d) => m.set(d.departmentId, d));
    return m;
  }, [departments]);

  const roleMap = useMemo(() => {
    const m = new Map<string, CustomRole>();
    roles.forEach((r) => m.set(r.roleId, r));
    return m;
  }, [roles]);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (departmentFilter !== "ALL") {
        if (departmentFilter === "UNASSIGNED" && u.departmentId) return false;
        if (
          departmentFilter !== "UNASSIGNED" &&
          u.departmentId !== departmentFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        (u.userNameAr || "").toLowerCase().includes(q) ||
        (u.userNameEn || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.jobTitleAr || "").toLowerCase().includes(q) ||
        (u.jobTitleEn || "").toLowerCase().includes(q)
      );
    });

    const byId = new Map<string, User>();
    filtered.forEach((u) => byId.set(u.userId, u));

    const childrenMap = new Map<string, User[]>();
    const roots: User[] = [];

    filtered.forEach((u) => {
      if (u.managerId && byId.has(u.managerId) && u.managerId !== u.userId) {
        const list = childrenMap.get(u.managerId) || [];
        list.push(u);
        childrenMap.set(u.managerId, list);
      } else {
        roots.push(u);
      }
    });

    const out: HierarchyRow[] = [];
    const visited = new Set<string>();
    const walk = (u: User, depth: number) => {
      if (visited.has(u.userId)) return;
      visited.add(u.userId);
      const kids = childrenMap.get(u.userId) || [];
      out.push({ user: u, depth, directReportsCount: kids.length });
      kids.forEach((k) => walk(k, depth + 1));
    };

    roots.forEach((r) => walk(r, 0));
    return out;
  }, [users, searchQuery, departmentFilter]);

  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
        {isAr
          ? "لا يوجد موظفون مطابقون لخيارات البحث الحالية."
          : "No employees match the current filters."}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="divide-y divide-slate-100">
        {rows.map(({ user, depth, directReportsCount }) => {
          const dept = user.departmentId
            ? deptMap.get(user.departmentId)
            : null;
          const userRoles = (user.customRoleIds || [])
            .map((id) => roleMap.get(id))
            .filter((r): r is CustomRole => Boolean(r));

          return (
            <div
              key={user.userId}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors"
              style={{
                paddingInlineStart: `${16 + Math.min(depth, 5) * 28}px`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    depth === 0
                      ? "bg-purple-100 text-purple-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {directReportsCount > 0 ? (
                    <GitBranch className="w-4 h-4" />
                  ) : (
                    <UserIcon className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-xs text-slate-900">
                      {isAr
                        ? user.userNameAr || user.username
                        : user.userNameEn || user.userNameAr || user.username}
                    </span>
                    {(user.jobTitleAr || user.jobTitleEn) && (
                      <span className="text-[11px] font-medium text-slate-500">
                        ·{" "}
                        {isAr
                          ? user.jobTitleAr || user.jobTitleEn
                          : user.jobTitleEn || user.jobTitleAr}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {user.role}
                    </span>
                    {directReportsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold">
                        {directReportsCount}{" "}
                        {isAr ? "مرؤوس مباشر" : "direct reports"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Building2 className="w-3 h-3 text-slate-400" />
                      {dept
                        ? isAr
                          ? dept.nameAr
                          : dept.nameEn || dept.nameAr
                        : isAr
                          ? "بدون قسم"
                          : "No department"}
                    </span>
                    {userRoles.map((r) => (
                      <span
                        key={r.roleId}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-bold"
                      >
                        <Shield className="w-2.5 h-2.5" />
                        {isAr ? r.nameAr : r.nameEn || r.nameAr}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onConfigureEmployee(user)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50 text-slate-700 hover:text-purple-800 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>{isAr ? "تخصيص الهيكل والدور" : "Configure Org"}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
