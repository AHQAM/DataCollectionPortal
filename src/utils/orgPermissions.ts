import { CustomRole, User } from "../types";

export interface EffectiveOrgPermissions {
  canApprove: boolean;
  canViewBi: boolean;
  canExportReports: boolean;
  canManageOrg: boolean;
  canManageProcedures: boolean;
  canViewAllDepartments: boolean;
  canCreateChannels: boolean;
}

/**
 * Mirrors backend `buildCompactOrgClaims` (firebase/functions/src/config/orgClaims.ts)
 * so Web navigation, sync queries, and UI guards stay 100% consistent with Auth Claims & Firestore Rules.
 */
export function resolveEffectivePermissions(
  user: User | null | undefined,
  roles: CustomRole[],
): EffectiveOrgPermissions {
  if (!user) {
    return {
      canApprove: false,
      canViewBi: false,
      canExportReports: false,
      canManageOrg: false,
      canManageProcedures: false,
      canViewAllDepartments: false,
      canCreateChannels: false,
    };
  }

  const isAdmin = user.role === "ADMIN";
  const isSupervisor = user.role === "SUPERVISOR";

  const perms: EffectiveOrgPermissions = {
    canApprove: isAdmin || isSupervisor,
    canViewBi: isAdmin || isSupervisor,
    canExportReports: isAdmin || isSupervisor,
    canManageOrg: isAdmin,
    canManageProcedures: isAdmin,
    canViewAllDepartments: isAdmin,
    canCreateChannels: isAdmin,
  };

  if (isAdmin) return perms;

  const assignedIds = user.customRoleIds || [];
  if (assignedIds.length === 0) return perms;

  for (const role of roles) {
    if (!role.isActive || !assignedIds.includes(role.roleId)) continue;
    if (role.permissions?.canApproveRequests) perms.canApprove = true;
    if (role.permissions?.canViewBi) perms.canViewBi = true;
    if (role.permissions?.canExportReports) perms.canExportReports = true;
    if (
      role.permissions?.canManageDepartments ||
      role.permissions?.canManageRoles
    ) {
      perms.canManageOrg = true;
    }
    if (role.permissions?.canManageProcedures) perms.canManageProcedures = true;
    if (role.permissions?.canViewAllDepartments || role.scope === "ALL") {
      perms.canViewAllDepartments = true;
    }
    if (role.permissions?.canCreateChannels) perms.canCreateChannels = true;
  }

  return perms;
}
