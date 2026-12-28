import React, { useState } from "react";
import {
  Building2,
  Shield,
  GitBranch,
  Plus,
  Search,
  CheckCircle2,
  Users,
  Rocket,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import {
  CustomRole,
  Department,
  RolePermissions,
  RoleScope,
  User,
} from "../../types";
import { DepartmentsTab } from "./org/DepartmentsTab";
import { RolesTab } from "./org/RolesTab";
import { OrgHierarchyTab } from "./org/OrgHierarchyTab";
import { DepartmentModal } from "./org/DepartmentModal";
import { RoleModal } from "./org/RoleModal";
import { EmployeeOrgModal } from "./org/EmployeeOrgModal";
import { StarterPacksWizardModal } from "./org/StarterPacksWizardModal";

type OrgTab = "departments" | "roles" | "hierarchy";

export const AdminOrganization: React.FC = () => {
  const {
    lang,
    users,
    departments,
    roles,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    createRole,
    updateRole,
    deleteRole,
    updateUserOrgAssignment,
    deployDepartmentStarterPack,
  } = useApp();

  const currentLang: "ar" | "en" = lang === "en" ? "en" : "ar";
  const isAr = currentLang === "ar";

  const [activeTab, setActiveTab] = useState<OrgTab>("departments");
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [toast, setToast] = useState<string | null>(null);

  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [defaultParentDeptId, setDefaultParentDeptId] = useState<string | null>(
    null,
  );

  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<CustomRole | null>(null);

  const [editingEmployee, setEditingEmployee] = useState<User | null>(null);
  const [showStarterPacks, setShowStarterPacks] = useState(false);

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  const mappedEmployeesCount = users.filter((u) =>
    Boolean(u.departmentId),
  ).length;
  const reportingLinksCount = users.filter((u) => Boolean(u.managerId)).length;

  const handleSaveDepartment = async (payload: {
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
  }) => {
    const res =
      payload.isEdit && payload.departmentId
        ? await updateDepartment(payload.departmentId, {
            nameAr: payload.nameAr,
            nameEn: payload.nameEn,
            descriptionAr: payload.descriptionAr,
            descriptionEn: payload.descriptionEn,
            parentDepartmentId: payload.parentDepartmentId,
            headUserId: payload.headUserId,
            sortOrder: payload.sortOrder,
            isActive: payload.isActive,
          })
        : await createDepartment({
            code: payload.code,
            nameAr: payload.nameAr,
            nameEn: payload.nameEn,
            descriptionAr: payload.descriptionAr,
            descriptionEn: payload.descriptionEn,
            parentDepartmentId: payload.parentDepartmentId,
            headUserId: payload.headUserId,
            sortOrder: payload.sortOrder,
          });

    if (!res.success) {
      alert(res.message || (isAr ? "حدث خطأ أثناء الحفظ" : "Save failed"));
      return;
    }

    setShowDeptModal(false);
    setEditingDept(null);
    setDefaultParentDeptId(null);
    notify(
      payload.isEdit
        ? isAr
          ? "تم تحديث القسم بنجاح"
          : "Department updated"
        : isAr
          ? "تم إنشاء القسم بنجاح"
          : "Department created",
    );
  };

  const handleDeleteDepartment = async (dept: Department) => {
    const ok = window.confirm(
      isAr
        ? `هل أنت متأكد من حذف القسم «${dept.nameAr}»؟`
        : `Delete department "${dept.nameEn || dept.nameAr}"?`,
    );
    if (!ok) return;

    const res = await deleteDepartment(dept.departmentId);
    if (!res.success) {
      alert(
        res.message ||
          (isAr ? "تعذر حذف القسم" : "Could not delete department"),
      );
      return;
    }
    notify(isAr ? "تم حذف القسم بنجاح" : "Department deleted");
  };

  const handleSaveRole = async (payload: {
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
  }) => {
    const res =
      payload.isEdit && payload.roleId
        ? await updateRole(payload.roleId, {
            nameAr: payload.nameAr,
            nameEn: payload.nameEn,
            descriptionAr: payload.descriptionAr,
            descriptionEn: payload.descriptionEn,
            scope: payload.scope,
            permissions: payload.permissions,
            isActive: payload.isActive,
          })
        : await createRole({
            code: payload.code,
            nameAr: payload.nameAr,
            nameEn: payload.nameEn,
            descriptionAr: payload.descriptionAr,
            descriptionEn: payload.descriptionEn,
            scope: payload.scope,
            permissions: payload.permissions,
          });

    if (!res.success) {
      alert(res.message || (isAr ? "حدث خطأ أثناء الحفظ" : "Save failed"));
      return;
    }

    setShowRoleModal(false);
    setEditingRole(null);
    notify(
      payload.isEdit
        ? isAr
          ? "تم تحديث الدور بنجاح"
          : "Role updated"
        : isAr
          ? "تم إنشاء الدور بنجاح"
          : "Role created",
    );
  };

  const handleDeleteRole = async (role: CustomRole) => {
    const ok = window.confirm(
      isAr
        ? `هل أنت متأكد من حذف الدور «${role.nameAr}»؟`
        : `Delete role "${role.nameEn || role.nameAr}"?`,
    );
    if (!ok) return;

    const res = await deleteRole(role.roleId);
    if (!res.success) {
      alert(res.message || (isAr ? "تعذر حذف الدور" : "Could not delete role"));
      return;
    }
    notify(isAr ? "تم حذف الدور بنجاح" : "Role deleted");
  };

  const handleSaveEmployeeOrg = async (payload: {
    targetUserId: string;
    departmentId: string | null;
    managerId: string | null;
    jobTitleAr: string | null;
    jobTitleEn: string | null;
    customRoleIds: string[];
  }) => {
    const res = await updateUserOrgAssignment(payload);
    if (!res.success) {
      alert(
        res.message ||
          (isAr
            ? "تعذر تحديث التعيين التنظيمي"
            : "Failed to update employee org"),
      );
      return;
    }
    setEditingEmployee(null);
    notify(
      isAr
        ? "تم تحديث الهيكل والأدوار للموظف بنجاح"
        : "Employee org & roles updated",
    );
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed top-16 end-6 z-50 bg-purple-950 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold border border-purple-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-purple-700" />
            <span>
              {isAr
                ? "الهيكل التنظيمي والأدوار القابلة للتخصيص"
                : "Configurable Organization, Roles & Hierarchy"}
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "إدارة الأقسام الرئيسية والفرعية، تخصيص الأدوار ومصفوفة الصلاحيات، وضبط التسلسل الإداري للاعتمادات."
              : "Configure company departments, nested sub-departments, custom roles with granular permissions, and employee reporting lines."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowStarterPacks(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Rocket className="w-4 h-4 text-indigo-600" />
            <span>{isAr ? "حزم التجهيز السريع" : "1-Click Starter Packs"}</span>
          </button>
          {activeTab === "departments" && (
            <button
              type="button"
              onClick={() => {
                setEditingDept(null);
                setDefaultParentDeptId(null);
                setShowDeptModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "إضافة قسم" : "Add Department"}</span>
            </button>
          )}
          {activeTab === "roles" && (
            <button
              type="button"
              onClick={() => {
                setEditingRole(null);
                setShowRoleModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-purple-700 text-white text-xs font-bold hover:bg-purple-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "إنشاء دور جديد" : "Create Role"}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-purple-600" />
            {isAr ? "الأقسام والإدارات" : "Departments"}
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {departments.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-indigo-600" />
            {isAr ? "الأدوار المخصصة" : "Custom Roles"}
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {roles.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-600" />
            {isAr ? "موظفون ضمن أقسام" : "Assigned to Depts"}
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {mappedEmployeesCount} / {users.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-amber-600" />
            {isAr ? "روابط التسلسل الإداري" : "Reporting Links"}
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {reportingLinksCount}
          </div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab("departments")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === "departments"
                ? "bg-purple-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isAr ? "الأقسام والشجرة التنظيمية" : "Departments"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("roles")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === "roles"
                ? "bg-purple-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{isAr ? "الأدوار والصلاحيات" : "Custom Roles"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("hierarchy")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === "hierarchy"
                ? "bg-purple-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>
              {isAr ? "التسلسل الإداري للموظفين" : "Reporting Hierarchy"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          {activeTab === "hierarchy" && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="ALL">
                {isAr ? "كل الأقسام" : "All Departments"}
              </option>
              <option value="UNASSIGNED">
                {isAr ? "بدون قسم" : "Unassigned"}
              </option>
              {departments.map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {isAr ? d.nameAr : d.nameEn || d.nameAr}
                </option>
              ))}
            </select>
          )}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? "بحث..." : "Search..."}
              className="w-full h-9 ps-8 pe-3 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === "departments" && (
        <DepartmentsTab
          lang={currentLang}
          departments={departments}
          users={users}
          searchQuery={searchQuery}
          onAddRoot={() => {
            setEditingDept(null);
            setDefaultParentDeptId(null);
            setShowDeptModal(true);
          }}
          onAddSubDepartment={(parentId) => {
            setEditingDept(null);
            setDefaultParentDeptId(parentId);
            setShowDeptModal(true);
          }}
          onEdit={(dept) => {
            setEditingDept(dept);
            setDefaultParentDeptId(null);
            setShowDeptModal(true);
          }}
          onDelete={handleDeleteDepartment}
        />
      )}

      {activeTab === "roles" && (
        <RolesTab
          lang={currentLang}
          roles={roles}
          users={users}
          searchQuery={searchQuery}
          onAdd={() => {
            setEditingRole(null);
            setShowRoleModal(true);
          }}
          onEdit={(role) => {
            setEditingRole(role);
            setShowRoleModal(true);
          }}
          onDelete={handleDeleteRole}
        />
      )}

      {activeTab === "hierarchy" && (
        <OrgHierarchyTab
          lang={currentLang}
          users={users}
          departments={departments}
          roles={roles}
          searchQuery={searchQuery}
          departmentFilter={departmentFilter}
          onConfigureEmployee={(u) => setEditingEmployee(u)}
        />
      )}

      {/* Modals */}
      <DepartmentModal
        isOpen={showDeptModal}
        onClose={() => {
          setShowDeptModal(false);
          setEditingDept(null);
          setDefaultParentDeptId(null);
        }}
        lang={currentLang}
        editingDepartment={editingDept}
        defaultParentId={defaultParentDeptId}
        departments={departments}
        users={users}
        onSave={handleSaveDepartment}
      />

      <RoleModal
        isOpen={showRoleModal}
        onClose={() => {
          setShowRoleModal(false);
          setEditingRole(null);
        }}
        lang={currentLang}
        editingRole={editingRole}
        onSave={handleSaveRole}
      />

      <EmployeeOrgModal
        isOpen={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        lang={currentLang}
        employee={editingEmployee}
        departments={departments}
        roles={roles}
        users={users}
        onSave={handleSaveEmployeeOrg}
      />

      <StarterPacksWizardModal
        isOpen={showStarterPacks}
        onClose={() => setShowStarterPacks(false)}
        lang={currentLang}
        existingDepartmentCodes={departments.map((d) => d.code)}
        onDeployPacks={deployDepartmentStarterPack}
      />
    </div>
  );
};

export default AdminOrganization;
