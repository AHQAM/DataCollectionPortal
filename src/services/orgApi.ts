import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import { Department, CustomRole, RolePermissions, RoleScope } from "../types";

export const orgApi = {
  createDepartment: async (payload: {
    code: string;
    nameAr: string;
    nameEn?: string;
    descriptionAr?: string;
    descriptionEn?: string;
    parentDepartmentId?: string | null;
    headUserId?: string | null;
    sortOrder?: number;
  }) => {
    const fn = httpsCallable(functions, "createDepartment");
    const res = await fn(payload);
    return res.data as { success: boolean; departmentId: string };
  },

  updateDepartment: async (
    departmentId: string,
    updates: Partial<Department>,
  ) => {
    const fn = httpsCallable(functions, "updateDepartment");
    const res = await fn({ departmentId, updates });
    return res.data as { success: boolean };
  },

  deleteDepartment: async (departmentId: string) => {
    const fn = httpsCallable(functions, "deleteDepartment");
    const res = await fn({ departmentId });
    return res.data as { success: boolean };
  },

  createRole: async (payload: {
    code: string;
    nameAr: string;
    nameEn?: string;
    descriptionAr?: string;
    descriptionEn?: string;
    scope: RoleScope;
    permissions: RolePermissions;
  }) => {
    const fn = httpsCallable(functions, "createRole");
    const res = await fn(payload);
    return res.data as { success: boolean; roleId: string };
  },

  updateRole: async (roleId: string, updates: Partial<CustomRole>) => {
    const fn = httpsCallable(functions, "updateRole");
    const res = await fn({ roleId, updates });
    return res.data as { success: boolean };
  },

  deleteRole: async (roleId: string) => {
    const fn = httpsCallable(functions, "deleteRole");
    const res = await fn({ roleId });
    return res.data as { success: boolean };
  },

  updateUserOrgAssignment: async (payload: {
    targetUserId: string;
    departmentId?: string | null;
    managerId?: string | null;
    jobTitleAr?: string | null;
    jobTitleEn?: string | null;
    customRoleIds?: string[];
  }) => {
    const fn = httpsCallable(functions, "updateUserOrgAssignment");
    const res = await fn(payload);
    return res.data as { success: boolean };
  },
};
