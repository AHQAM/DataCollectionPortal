import React from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import {
  UserRole,
  Branch,
  Region,
  Department,
  CustomRole,
  User,
} from "../../../types";

interface UserCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: "ar" | "en";
  branches: Branch[];
  regions: Region[];
  departments?: Department[];
  roles?: CustomRole[];
  existingUsers?: User[];
  newDepartmentId?: string;
  setNewDepartmentId?: (val: string) => void;
  newManagerId?: string;
  setNewManagerId?: (val: string) => void;
  newJobTitleAr?: string;
  setNewJobTitleAr?: (val: string) => void;
  newCustomRoleIds?: string[];
  setNewCustomRoleIds?: (val: string[]) => void;

  newRole: UserRole;
  setNewRole: (val: UserRole) => void;
  newRegionNo: string;
  setNewRegionNo: (val: string) => void;
  newRepNo: string;
  setNewRepNo: (val: string) => void;
  newRepNameAr: string;
  setNewRepNameAr: (val: string) => void;
  newRepNameEn: string;
  setNewRepNameEn: (val: string) => void;
  newBranchId: string;
  setNewBranchId: (val: string) => void;
  newAllowedRegions: string[];
  setNewAllowedRegions: (val: string[]) => void;
  newPermissions: {
    canManageUsers: boolean;
    canManageRequests: boolean;
    canManageRegions: boolean;
    canViewAllBranches: boolean;
  };
  setNewPermissions: (val: any) => void;

  onSubmit: (e: React.FormEvent) => void;
}

export const UserCreateModal: React.FC<UserCreateModalProps> = ({
  isOpen,
  onClose,
  lang,
  branches,
  regions,
  departments = [],
  roles = [],
  existingUsers = [],
  newDepartmentId = "",
  setNewDepartmentId,
  newManagerId = "",
  setNewManagerId,
  newJobTitleAr = "",
  setNewJobTitleAr,
  newCustomRoleIds = [],
  setNewCustomRoleIds,
  newRole,
  setNewRole,
  newRegionNo,
  setNewRegionNo,
  newRepNo,
  setNewRepNo,
  newRepNameAr,
  setNewRepNameAr,
  newRepNameEn,
  setNewRepNameEn,
  newBranchId,
  setNewBranchId,
  newAllowedRegions,
  setNewAllowedRegions,
  newPermissions,
  setNewPermissions,
  onSubmit,
}) => {
  const { t, i18n } = useTranslation();
  const currentLang =
    (lang as "ar" | "en") || (i18n.language as "ar" | "en") || "ar";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-2xl p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h2 className="font-extrabold text-sm text-slate-900">
            {t("users.createTitle", { lng: currentLang })}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {t("users.roleLabel", { lng: currentLang })}
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold"
              >
                <option value="REP">
                  {t("users.roleRepOption", { lng: currentLang })}
                </option>
                <option value="SUPERVISOR">
                  {t("users.roleSupervisorOption", { lng: currentLang })}
                </option>
                <option value="ADMIN">
                  {t("users.roleAdminOption", { lng: currentLang })}
                </option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {t("users.branchLabel", { lng: currentLang })}
              </label>
              <select
                value={newBranchId}
                onChange={(e) => setNewBranchId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold"
              >
                {branches
                  .filter((b) => b.isActive !== false)
                  .map((b) => (
                    <option key={b.branchId} value={b.branchId}>
                      {currentLang === "ar" ? b.branchNameAr : b.branchNameEn}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {newRole === "REP"
                  ? t("users.regionNoLabel", { lng: currentLang })
                  : t("users.emailLabel", { lng: currentLang })}
              </label>
              <input
                type={newRole === "REP" ? "text" : "email"}
                value={newRegionNo}
                onChange={(e) => {
                  setNewRegionNo(e.target.value);
                  if (newRole === "REP") {
                    setNewRepNo(`REP-${e.target.value}`);
                    setNewAllowedRegions([e.target.value]);
                  }
                }}
                placeholder={
                  newRole === "REP"
                    ? t("users.regionNoPlaceholder", { lng: currentLang })
                    : "email@example.com"
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono font-bold"
                required
              />
            </div>

            {newRole === "REP" && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t("users.userNoLabel", { lng: currentLang })}
                </label>
                <input
                  type="text"
                  value={newRepNo}
                  onChange={(e) => setNewRepNo(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono"
                  required
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {t("users.userNameArLabel", { lng: currentLang })}
            </label>
            <input
              type="text"
              value={newRepNameAr}
              onChange={(e) => setNewRepNameAr(e.target.value)}
              placeholder={t("users.userNameArPlaceholder", {
                lng: currentLang,
              })}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 font-bold"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {t("users.userNameEnLabel", { lng: currentLang })}
            </label>
            <input
              type="text"
              value={newRepNameEn}
              onChange={(e) => setNewRepNameEn(e.target.value)}
              placeholder={t("users.userNameEnPlaceholder", {
                lng: currentLang,
              })}
              className="w-full h-10 px-3 rounded-xl border border-slate-300"
            />
          </div>

          {/* Multi-Region Assignment Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {t("users.authorizedRegionsLabel", { lng: currentLang })}
            </label>
            <div className="flex flex-wrap gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 max-h-32 overflow-y-auto">
              {regions
                .filter((r) => r.isActive !== false)
                .map((reg) => {
                  const isChecked = newAllowedRegions.includes(reg.regionNo);
                  return (
                    <label
                      key={reg.regionNo}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-bold cursor-pointer transition-all ${
                        isChecked
                          ? "bg-purple-900 text-white border-purple-900"
                          : "bg-white text-slate-700 border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewAllowedRegions([
                              ...newAllowedRegions,
                              reg.regionNo,
                            ]);
                          } else {
                            setNewAllowedRegions(
                              newAllowedRegions.filter(
                                (r) => r !== reg.regionNo,
                              ),
                            );
                          }
                        }}
                        className="hidden"
                      />
                      #{reg.regionNo}
                    </label>
                  );
                })}
            </div>
          </div>

          {/* Granular Permissions for Supervisor */}
          {newRole === "SUPERVISOR" && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <label className="block font-bold text-slate-700 mb-2">
                {t("users.supervisorPermissionsLabel", { lng: currentLang })}
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canManageUsers}
                    onChange={(e) =>
                      setNewPermissions({
                        ...newPermissions,
                        canManageUsers: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-purple-700 rounded border-slate-300 focus:ring-purple-600"
                  />
                  {t("users.permManageUsers", { lng: currentLang })}
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canManageRequests}
                    onChange={(e) =>
                      setNewPermissions({
                        ...newPermissions,
                        canManageRequests: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-purple-700 rounded border-slate-300 focus:ring-purple-600"
                  />
                  {t("users.permManageRequests", { lng: currentLang })}
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canManageRegions}
                    onChange={(e) =>
                      setNewPermissions({
                        ...newPermissions,
                        canManageRegions: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-purple-700 rounded border-slate-300 focus:ring-purple-600"
                  />
                  {t("users.permManageRegions", { lng: currentLang })}
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPermissions.canViewAllBranches}
                    onChange={(e) =>
                      setNewPermissions({
                        ...newPermissions,
                        canViewAllBranches: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-purple-700 rounded border-slate-300 focus:ring-purple-600"
                  />
                  {t("users.permViewAllBranches", { lng: currentLang })}
                </label>
              </div>
            </div>
          )}

          {setNewDepartmentId && setNewManagerId && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="font-extrabold text-slate-700 text-[11px]">
                {currentLang === "ar"
                  ? "الهيكل التنظيمي والأدوار المخصصة (اختياري)"
                  : "Organization, Hierarchy & Custom Roles (Optional)"}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    {currentLang === "ar" ? "القسم" : "Department"}
                  </label>
                  <select
                    value={newDepartmentId}
                    onChange={(e) => setNewDepartmentId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">
                      {currentLang === "ar" ? "— بدون قسم —" : "— None —"}
                    </option>
                    {departments
                      .filter((d) => d.isActive !== false)
                      .map((d) => (
                        <option key={d.departmentId} value={d.departmentId}>
                          {currentLang === "ar"
                            ? d.nameAr
                            : d.nameEn || d.nameAr}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    {currentLang === "ar" ? "المدير المباشر" : "Direct Manager"}
                  </label>
                  <select
                    value={newManagerId}
                    onChange={(e) => setNewManagerId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">
                      {currentLang === "ar" ? "— بدون مدير —" : "— None —"}
                    </option>
                    {existingUsers
                      .filter((u) => u.isActive !== false)
                      .map((u) => (
                        <option key={u.userId} value={u.userId}>
                          {currentLang === "ar"
                            ? u.userNameAr || u.username
                            : u.userNameEn || u.userNameAr || u.username}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              {setNewJobTitleAr && (
                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    {currentLang === "ar" ? "المسمى الوظيفي" : "Job Title"}
                  </label>
                  <input
                    type="text"
                    value={newJobTitleAr}
                    onChange={(e) => setNewJobTitleAr(e.target.value)}
                    placeholder={
                      currentLang === "ar"
                        ? "مثال: ميرشندايزر / أخصائي موارد بشرية"
                        : "e.g. Merchandiser / HR Specialist"
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              )}
              {setNewCustomRoleIds && roles.length > 0 && (
                <div>
                  <div className="font-bold text-slate-600 mb-1">
                    {currentLang === "ar" ? "الأدوار المخصصة" : "Custom Roles"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roles
                      .filter((r) => r.isActive !== false)
                      .map((r) => {
                        const checked = newCustomRoleIds.includes(r.roleId);
                        return (
                          <button
                            key={r.roleId}
                            type="button"
                            onClick={() =>
                              setNewCustomRoleIds(
                                checked
                                  ? newCustomRoleIds.filter(
                                      (id) => id !== r.roleId,
                                    )
                                  : [...newCustomRoleIds, r.roleId],
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              checked
                                ? "bg-purple-700 text-white border-purple-700"
                                : "bg-white text-slate-700 border-slate-300"
                            }`}
                          >
                            {currentLang === "ar"
                              ? r.nameAr
                              : r.nameEn || r.nameAr}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-3 bg-purple-50 rounded-xl text-[11px] text-purple-900 space-y-1">
            <span className="font-bold">
              {t("users.securityNotesTitle", { lng: currentLang })}
            </span>
            <div>• {t("users.securityNote1", { lng: currentLang })}</div>
            <div>• {t("users.securityNote2", { lng: currentLang })}</div>
            <div>• {t("users.securityNote3", { lng: currentLang })}</div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              {t("users.cancel", { lng: currentLang })}
            </button>
            <button
              type="submit"
              className="flex-1 h-10 rounded-xl bg-purple-900 hover:bg-purple-800 text-white font-bold cursor-pointer"
            >
              {t("users.createAndActivate", { lng: currentLang })}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
