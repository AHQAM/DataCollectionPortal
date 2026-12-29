import { DocumentSnapshot } from "firebase-admin/firestore";
import { db } from "./db";
import { USER_ROLES } from "../roles";

export const VALID_ROLE_SCOPES = [
  "OWN",
  "TEAM",
  "DEPARTMENT",
  "BRANCH",
  "ALL",
] as const;

export type RoleScope = (typeof VALID_ROLE_SCOPES)[number];

export interface RolePermissions {
  canSubmitProcedures: boolean;
  canApproveRequests: boolean;
  canManageProcedures: boolean;
  canManageDepartments: boolean;
  canManageRoles: boolean;
  canManageUsers: boolean;
  canManageFieldCampaigns: boolean;
  canViewBi: boolean;
  canExportReports: boolean;
  canViewAllDepartments: boolean;
  canViewAllBranches: boolean;
  canCreateChannels: boolean;
}

export const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  canSubmitProcedures: true,
  canApproveRequests: false,
  canManageProcedures: false,
  canManageDepartments: false,
  canManageRoles: false,
  canManageUsers: false,
  canManageFieldCampaigns: false,
  canViewBi: false,
  canExportReports: false,
  canViewAllDepartments: false,
  canViewAllBranches: false,
  canCreateChannels: false,
};

export const ROLE_PERMISSION_KEYS = Object.keys(
  DEFAULT_ROLE_PERMISSIONS,
) as Array<keyof RolePermissions>;

export function sanitizeRolePermissions(
  raw: unknown,
  fallback: RolePermissions = DEFAULT_ROLE_PERMISSIONS,
): RolePermissions {
  const source =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const result: RolePermissions = { ...fallback };
  for (const key of ROLE_PERMISSION_KEYS) {
    if (key in source) {
      result[key] = Boolean(source[key]);
    }
  }
  return result;
}

export function isValidRoleScope(value: unknown): value is RoleScope {
  return (
    typeof value === "string" &&
    (VALID_ROLE_SCOPES as readonly string[]).includes(value)
  );
}

export function sanitizeCustomRoleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    if (
      typeof item === "string" &&
      item.trim().length > 0 &&
      item.length <= 64
    ) {
      unique.add(item.trim());
    }
    if (unique.size >= 20) break;
  }
  return Array.from(unique);
}

/**
 * Checks whether setting `nodeId`'s parent to `candidateParentId` creates a cycle.
 */
export async function wouldCreateHierarchyCycle(
  collectionName: "departments" | "users",
  parentField: "parentDepartmentId" | "managerId",
  nodeId: string,
  candidateParentId: string | null | undefined,
): Promise<boolean> {
  if (!candidateParentId) return false;
  if (candidateParentId === nodeId) return true;

  const visited = new Set<string>([nodeId]);
  let currentId: string | null = candidateParentId;
  let hops = 0;

  while (currentId && hops < 50) {
    if (visited.has(currentId)) return true;
    visited.add(currentId);

    const docSnap: DocumentSnapshot = await db
      .collection(collectionName)
      .doc(currentId)
      .get();
    if (!docSnap.exists) break;

    const nextParent: unknown = docSnap.data()?.[parentField];
    currentId =
      typeof nextParent === "string" && nextParent.trim().length > 0
        ? nextParent.trim()
        : null;
    hops += 1;
  }

  return hops >= 50;
}

export interface CompactOrgClaims {
  departmentId: string | null;
  canApprove: boolean;
  canViewBi: boolean;
  canManageOrg: boolean;
  canManageProcedures: boolean;
  canViewAllDepartments: boolean;
  canCreateChannels: boolean;
}

/**
 * Derives compact capability flags for Firebase Auth Custom Claims (<1 KB JWT budget).
 * Reads active custom roles assigned to the user and merges them with base role capabilities.
 */
export async function buildCompactOrgClaims(userData: {
  role?: string;
  departmentId?: string | null;
  customRoleIds?: unknown;
}): Promise<CompactOrgClaims> {
  const isAdmin = userData.role === USER_ROLES.ADMIN;
  const isSupervisor = userData.role === USER_ROLES.SUPERVISOR;
  const departmentId =
    typeof userData.departmentId === "string" &&
    userData.departmentId.trim().length > 0
      ? userData.departmentId.trim()
      : null;

  const claims: CompactOrgClaims = {
    departmentId,
    canApprove: isAdmin || isSupervisor,
    canViewBi: isAdmin || isSupervisor,
    canManageOrg: isAdmin,
    canManageProcedures: isAdmin,
    canViewAllDepartments: isAdmin,
    canCreateChannels: isAdmin,
  };

  if (isAdmin) {
    return claims;
  }

  const roleIds = sanitizeCustomRoleIds(userData.customRoleIds);
  if (roleIds.length === 0) {
    return claims;
  }

  try {
    const roleDocs = await Promise.all(
      roleIds.map((roleId) => db.collection("roles").doc(roleId).get()),
    );
    for (const snap of roleDocs) {
      if (!snap.exists) continue;
      const roleData = snap.data();
      if (!roleData || roleData.isActive === false) continue;
      const perms = sanitizeRolePermissions(roleData.permissions);
      if (perms.canApproveRequests) claims.canApprove = true;
      if (perms.canViewBi) claims.canViewBi = true;
      if (perms.canManageDepartments || perms.canManageRoles) {
        claims.canManageOrg = true;
      }
      if (perms.canManageProcedures) claims.canManageProcedures = true;
      if (perms.canViewAllDepartments || roleData.scope === "ALL") {
        claims.canViewAllDepartments = true;
      }
      if (perms.canCreateChannels) claims.canCreateChannels = true;
    }
  } catch (err) {
    console.warn("Could not resolve custom roles for org claims:", err);
  }

  return claims;
}
