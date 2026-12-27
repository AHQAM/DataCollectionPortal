import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "../../context/AppContext";
import { UserRole } from "../../types";
import { CheckCircle2 } from "lucide-react";
import { AdminUserImportModal } from "./AdminUserImportModal";
import { UserFilters } from "./users/UserFilters";
import { UserTableRow } from "./users/UserTableRow";
import { UserCreateModal } from "./users/UserCreateModal";

export const AdminUsers: React.FC = () => {
  const {
    lang,
    users,
    branches,
    regions,
    departments,
    roles,
    resetUserPassword,
    unlockUser,
    releaseUserDevice,
    createUser,
    deleteUser,
  } = useApp();

  const { t, i18n } = useTranslation();
  const currentLang =
    (lang as "ar" | "en") || (i18n.language as "ar" | "en") || "ar";

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New User Form State
  const [newRole, setNewRole] = useState<UserRole>("REP");
  const [newRegionNo, setNewRegionNo] = useState("");
  const [newRepNo, setNewRepNo] = useState("");
  const [newRepNameAr, setNewRepNameAr] = useState("");
  const [newRepNameEn, setNewRepNameEn] = useState("");
  const [newBranchId, setNewBranchId] = useState(branches[0]?.branchId || "");
  const [newAllowedRegions, setNewAllowedRegions] = useState<string[]>([]);
  const [newDepartmentId, setNewDepartmentId] = useState("");
  const [newManagerId, setNewManagerId] = useState("");
  const [newJobTitleAr, setNewJobTitleAr] = useState("");
  const [newCustomRoleIds, setNewCustomRoleIds] = useState<string[]>([]);
  const [newPermissions, setNewPermissions] = useState({
    canManageUsers: false,
    canManageRequests: false,
    canManageRegions: false,
    canViewAllBranches: false,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNameAr = (u.userNameAr || "").toLowerCase().includes(q);
      const matchNameEn = (u.userNameEn || "").toLowerCase().includes(q);
      const matchReg = (u.regionNo || "").toLowerCase().includes(q);
      const matchRepNo = (u.userNo || "").toLowerCase().includes(q);
      const matchUsername = (u.username || "").toLowerCase().includes(q);
      const matchEmail = (u.email || "").toLowerCase().includes(q);
      if (
        !matchNameAr &&
        !matchNameEn &&
        !matchReg &&
        !matchRepNo &&
        !matchUsername &&
        !matchEmail
      )
        return false;
    }
    return true;
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepNameAr.trim()) {
      alert(t("users.arabicNameRequired", { lng: currentLang }));
      return;
    }
    if (!newRegionNo.trim()) {
      alert(t("users.regionOrEmailRequired", { lng: currentLang }));
      return;
    }
    if (!newBranchId) {
      alert(t("users.selectBranch", { lng: currentLang }));
      return;
    }

    try {
      await createUser({
        role: newRole,
        regionNo: newRegionNo.trim(), // For REP: region number (login). For Admin/Supervisor: email.
        userNo: newRepNo.trim() || undefined,
        userNameAr: newRepNameAr.trim(),
        userNameEn: newRepNameEn.trim() || undefined,
        branchId: newBranchId,
        departmentId: newDepartmentId || null,
        managerId: newManagerId || null,
        jobTitleAr: newJobTitleAr.trim() || null,
        customRoleIds: newCustomRoleIds,
        allowedRegionNos:
          newAllowedRegions.length > 0
            ? newAllowedRegions
            : [newRegionNo.trim()],
        permissions: newRole === "SUPERVISOR" ? newPermissions : undefined,
      });
      setShowCreateModal(false);
      showToast(t("users.userCreatedSuccess", { lng: currentLang }));
      // Reset form
      setNewRegionNo("");
      setNewRepNo("");
      setNewRepNameAr("");
      setNewRepNameEn("");
      setNewAllowedRegions([]);
      setNewDepartmentId("");
      setNewManagerId("");
      setNewJobTitleAr("");
      setNewCustomRoleIds([]);
      setNewRole("REP");
    } catch (err: any) {
      console.error(err);
      const msg =
        err?.details?.message ||
        err?.message ||
        t("users.errorCreatingUser", { lng: currentLang });
      alert(msg);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 end-6 z-50 bg-purple-950 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-xs font-bold border border-purple-800 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header, Search and Filters */}
      <UserFilters
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        lang={currentLang}
        onShowImportModal={() => setShowImportModal(true)}
        onShowCreateModal={() => setShowCreateModal(true)}
      />

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-start">
                  {t("users.colUser", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-start">
                  {t("users.colRegionNo", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-start">
                  {t("users.colAllowedRegions", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-start">
                  {t("users.colBranch", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-start">
                  {t("users.colBoundDevice", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-start">
                  {t("users.colAccountStatus", { lng: currentLang })}
                </th>
                <th className="px-4 py-3 text-center">
                  {t("users.colAdminActions", { lng: currentLang })}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                return (
                  <UserTableRow
                    key={u.userId}
                    user={u}
                    lang={currentLang}
                    departments={departments}
                    roles={roles}
                    onResetPassword={(id) => {
                      void resetUserPassword(id).then((result) => {
                        showToast(
                          result.success
                            ? `${result.message}${result.temporaryPassword ? ` ${result.temporaryPassword}` : ""}`
                            : result.message,
                        );
                      });
                    }}
                    onUnlockUser={(id) => {
                      unlockUser(id);
                      showToast(
                        t("users.accountUnlockedSuccess", { lng: currentLang }),
                      );
                    }}
                    onReleaseDevice={(id) => {
                      releaseUserDevice(id);
                      showToast(
                        t("users.deviceUnlinkedSuccess", { lng: currentLang }),
                      );
                    }}
                    onDeleteUser={(id) => {
                      if (
                        window.confirm(
                          "Are you sure you want to delete this user?",
                        )
                      ) {
                        void deleteUser(id).then(
                          (result: { success: boolean }) => {
                            showToast(
                              result.success
                                ? t("users.accountDeletedSuccess", {
                                    lng: currentLang,
                                  }) || "User deleted successfully"
                                : "Failed to delete user",
                            );
                          },
                        );
                      }
                    }}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      <UserCreateModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        lang={currentLang}
        branches={branches.filter((b) => b.isActive !== false)}
        regions={regions.filter((r) => r.isActive !== false)}
        departments={departments}
        roles={roles}
        existingUsers={users}
        newDepartmentId={newDepartmentId}
        setNewDepartmentId={setNewDepartmentId}
        newManagerId={newManagerId}
        setNewManagerId={setNewManagerId}
        newJobTitleAr={newJobTitleAr}
        setNewJobTitleAr={setNewJobTitleAr}
        newCustomRoleIds={newCustomRoleIds}
        setNewCustomRoleIds={setNewCustomRoleIds}
        newRole={newRole}
        setNewRole={setNewRole}
        newRegionNo={newRegionNo}
        setNewRegionNo={setNewRegionNo}
        newRepNo={newRepNo}
        setNewRepNo={setNewRepNo}
        newRepNameAr={newRepNameAr}
        setNewRepNameAr={setNewRepNameAr}
        newRepNameEn={newRepNameEn}
        setNewRepNameEn={setNewRepNameEn}
        newBranchId={newBranchId}
        setNewBranchId={setNewBranchId}
        newAllowedRegions={newAllowedRegions}
        setNewAllowedRegions={setNewAllowedRegions}
        newPermissions={newPermissions}
        setNewPermissions={setNewPermissions}
        onSubmit={handleCreateSubmit}
      />

      {/* Bulk Excel Import Modal */}
      <AdminUserImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={(count) =>
          showToast(t("users.importSuccess", { count, lng: currentLang }))
        }
      />
    </div>
  );
};
