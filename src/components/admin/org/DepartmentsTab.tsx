import React, { useMemo } from "react";
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Users,
  GitBranch,
  UserCheck,
} from "lucide-react";
import { Department, User } from "../../../types";

interface DepartmentsTabProps {
  lang: "ar" | "en";
  departments: Department[];
  users: User[];
  searchQuery: string;
  onAddRoot: () => void;
  onAddSubDepartment: (parentId: string) => void;
  onEdit: (dept: Department) => void;
  onDelete: (dept: Department) => void;
}

interface DeptTreeNode {
  dept: Department;
  children: DeptTreeNode[];
  depth: number;
}

export const DepartmentsTab: React.FC<DepartmentsTabProps> = ({
  lang,
  departments,
  users,
  searchQuery,
  onAddRoot,
  onAddSubDepartment,
  onEdit,
  onDelete,
}) => {
  const isAr = lang === "ar";

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    users.forEach((u) => map.set(u.userId, u));
    return map;
  }, [users]);

  const employeeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((u) => {
      if (u.departmentId) {
        counts.set(u.departmentId, (counts.get(u.departmentId) || 0) + 1);
      }
    });
    return counts;
  }, [users]);

  const orderedNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? departments.filter(
          (d) =>
            d.code.toLowerCase().includes(q) ||
            d.nameAr.toLowerCase().includes(q) ||
            (d.nameEn || "").toLowerCase().includes(q),
        )
      : departments;

    const byId = new Map<string, Department>();
    filtered.forEach((d) => byId.set(d.departmentId, d));

    const childrenMap = new Map<string, Department[]>();
    const roots: Department[] = [];

    const sorted = [...filtered].sort(
      (a, b) =>
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.code.localeCompare(b.code),
    );

    sorted.forEach((d) => {
      if (d.parentDepartmentId && byId.has(d.parentDepartmentId)) {
        const list = childrenMap.get(d.parentDepartmentId) || [];
        list.push(d);
        childrenMap.set(d.parentDepartmentId, list);
      } else {
        roots.push(d);
      }
    });

    const flat: DeptTreeNode[] = [];
    const visited = new Set<string>();
    const visit = (dept: Department, depth: number) => {
      if (visited.has(dept.departmentId)) return;
      visited.add(dept.departmentId);
      const kids = childrenMap.get(dept.departmentId) || [];
      flat.push({ dept, children: [], depth });
      kids.forEach((child) => visit(child, depth + 1));
    };

    roots.forEach((r) => visit(r, 0));
    return flat;
  }, [departments, searchQuery]);

  if (orderedNodes.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <Building2 className="w-10 h-10 text-purple-300 mx-auto" />
        <h3 className="font-extrabold text-sm text-slate-800">
          {isAr ? "لا توجد أقسام مضافة بعد" : "No departments configured yet"}
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {isAr
            ? "ابدأ بإضافة أقسام الشركة (مثل: الموارد البشرية، المبيعات، الميرشندايزر، العمليات، تقنية المعلومات) ويمكنك إنشاء أقسام فرعية تحت أي قسم."
            : "Start by creating your company departments (e.g., HR, Sales, Merchandising, Operations, IT) and nest sub-departments to any depth."}
        </p>
        <button
          type="button"
          onClick={onAddRoot}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? "إضافة أول قسم" : "Create First Department"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="divide-y divide-slate-100">
        {orderedNodes.map(({ dept, depth }) => {
          const head = dept.headUserId ? userMap.get(dept.headUserId) : null;
          const empCount = employeeCounts.get(dept.departmentId) || 0;
          return (
            <div
              key={dept.departmentId}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50/70 transition-colors"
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
                  {depth === 0 ? (
                    <Building2 className="w-4 h-4" />
                  ) : (
                    <GitBranch className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-xs text-slate-900">
                      {isAr ? dept.nameAr : dept.nameEn || dept.nameAr}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold">
                      {dept.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        dept.isActive !== false
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {dept.isActive !== false
                        ? isAr
                          ? "نشط"
                          : "Active"
                        : isAr
                          ? "معطل"
                          : "Inactive"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-purple-600" />
                      {head
                        ? isAr
                          ? head.userNameAr
                          : head.userNameEn || head.userNameAr
                        : isAr
                          ? "بلا مدير محدد"
                          : "No head assigned"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" />
                      {empCount} {isAr ? "موظف" : "employees"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddSubDepartment(dept.departmentId)}
                  className="px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  title={isAr ? "إضافة قسم فرعي" : "Add Sub-Department"}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {isAr ? "قسم فرعي" : "Sub-Dept"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(dept)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-purple-700 hover:bg-purple-50 cursor-pointer"
                  title={isAr ? "تعديل" : "Edit"}
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(dept)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title={isAr ? "حذف" : "Delete"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
