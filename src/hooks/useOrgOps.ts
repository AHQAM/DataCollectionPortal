import { orgApi } from "../services";
import { Department, CustomRole, RolePermissions, RoleScope } from "../types";
import { logAudit } from "../utils/audit";

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: { message?: string } };
    if (e.details?.message) return e.details.message;
    if (e.message) return e.message;
  }
  return fallback;
}

export const useOrgOps = () => {
  return {
    createDepartment: async (payload: {
      code: string;
      nameAr: string;
      nameEn?: string;
      descriptionAr?: string;
      descriptionEn?: string;
      parentDepartmentId?: string | null;
      headUserId?: string | null;
      sortOrder?: number;
    }): Promise<{
      success: boolean;
      departmentId?: string;
      message?: string;
    }> => {
      try {
        const res = await orgApi.createDepartment(payload);
        logAudit("DEPARTMENT_CREATED", "DEPARTMENT", res.departmentId, {
          code: payload.code,
          nameAr: payload.nameAr,
        });
        return { success: true, departmentId: res.departmentId };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to create department."),
        };
      }
    },

    updateDepartment: async (
      departmentId: string,
      updates: Partial<Department>,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await orgApi.updateDepartment(departmentId, updates);
        logAudit("DEPARTMENT_UPDATED", "DEPARTMENT", departmentId, {
          updatedFields: Object.keys(updates),
        });
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to update department."),
        };
      }
    },

    deleteDepartment: async (
      departmentId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await orgApi.deleteDepartment(departmentId);
        logAudit("DEPARTMENT_DELETED", "DEPARTMENT", departmentId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to delete department."),
        };
      }
    },

    createRole: async (payload: {
      code: string;
      nameAr: string;
      nameEn?: string;
      descriptionAr?: string;
      descriptionEn?: string;
      scope: RoleScope;
      permissions: RolePermissions;
    }): Promise<{ success: boolean; roleId?: string; message?: string }> => {
      try {
        const res = await orgApi.createRole(payload);
        logAudit("ROLE_CREATED", "ROLE", res.roleId, {
          code: payload.code,
          scope: payload.scope,
        });
        return { success: true, roleId: res.roleId };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to create role."),
        };
      }
    },

    updateRole: async (
      roleId: string,
      updates: Partial<CustomRole>,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await orgApi.updateRole(roleId, updates);
        logAudit("ROLE_UPDATED", "ROLE", roleId, {
          updatedFields: Object.keys(updates),
        });
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to update role."),
        };
      }
    },

    deleteRole: async (
      roleId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await orgApi.deleteRole(roleId);
        logAudit("ROLE_DELETED", "ROLE", roleId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(err, "Failed to delete role."),
        };
      }
    },

    updateUserOrgAssignment: async (payload: {
      targetUserId: string;
      departmentId?: string | null;
      managerId?: string | null;
      jobTitleAr?: string | null;
      jobTitleEn?: string | null;
      customRoleIds?: string[];
    }): Promise<{ success: boolean; message?: string }> => {
      try {
        await orgApi.updateUserOrgAssignment(payload);
        logAudit("USER_ORG_UPDATED", "USER", payload.targetUserId, {
          departmentId: payload.departmentId ?? null,
          managerId: payload.managerId ?? null,
        });
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractErrorMessage(
            err,
            "Failed to update employee org assignment.",
          ),
        };
      }
    },
  };
};
