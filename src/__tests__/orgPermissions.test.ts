import { describe, it, expect } from "vitest";
import { resolveEffectivePermissions } from "../utils/orgPermissions";
import { CustomRole, User } from "../types";

const baseUser = (overrides: Partial<User> = {}): User =>
  ({
    userId: "u-1",
    username: "u1",
    regionNo: "101",
    allowedRegionNos: ["101"],
    userNo: "U1",
    userNameAr: "موظف",
    branchId: "B1",
    role: "REP",
    mustChangePassword: false,
    isActive: true,
    failedLoginCount: 0,
    sessionVersion: 1,
    deviceBindingStatus: "UNBOUND",
    maxAllowedDevices: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  }) as User;

const sampleRoles: CustomRole[] = [
  {
    roleId: "HR_OPS",
    code: "HR_OPS",
    nameAr: "عمليات الموارد البشرية",
    nameEn: "HR Ops",
    scope: "DEPARTMENT",
    isActive: true,
    permissions: {
      canSubmitProcedures: true,
      canApproveRequests: true,
      canManageProcedures: true,
      canManageDepartments: true,
      canManageRoles: false,
      canManageUsers: false,
      canManageFieldCampaigns: false,
      canViewBi: true,
      canExportReports: true,
      canViewAllDepartments: false,
      canViewAllBranches: false,
    },
  },
  {
    roleId: "DISABLED_EXEC",
    code: "DISABLED_EXEC",
    nameAr: "معطل",
    nameEn: "Disabled Exec",
    scope: "ALL",
    isActive: false,
    permissions: {
      canSubmitProcedures: true,
      canApproveRequests: true,
      canManageProcedures: true,
      canManageDepartments: true,
      canManageRoles: true,
      canManageUsers: true,
      canManageFieldCampaigns: true,
      canViewBi: true,
      canExportReports: true,
      canViewAllDepartments: true,
      canViewAllBranches: true,
    },
  },
];

describe("resolveEffectivePermissions", () => {
  it("grants full permissions to ADMIN", () => {
    const perms = resolveEffectivePermissions(
      baseUser({ role: "ADMIN" }),
      sampleRoles,
    );
    expect(perms).toEqual({
      canApprove: true,
      canViewBi: true,
      canExportReports: true,
      canManageOrg: true,
      canManageProcedures: true,
      canViewAllDepartments: true,
      canCreateChannels: true,
    });
  });

  it("merges active custom roles for REP and ignores inactive roles", () => {
    const perms = resolveEffectivePermissions(
      baseUser({
        role: "REP",
        customRoleIds: ["HR_OPS", "DISABLED_EXEC"],
      }),
      sampleRoles,
    );
    expect(perms).toEqual({
      canApprove: true,
      canViewBi: true,
      canExportReports: true,
      canManageOrg: true,
      canManageProcedures: true,
      canViewAllDepartments: false,
      canCreateChannels: false,
    });
  });

  it("returns false for all flags when user is null", () => {
    expect(resolveEffectivePermissions(null, sampleRoles)).toEqual({
      canApprove: false,
      canViewBi: false,
      canExportReports: false,
      canManageOrg: false,
      canManageProcedures: false,
      canViewAllDepartments: false,
      canCreateChannels: false,
    });
  });
});
