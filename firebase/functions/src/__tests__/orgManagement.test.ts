import fft from "firebase-functions-test";

const testEnv = fft();

const mockSetCustomUserClaims = jest.fn().mockResolvedValue(undefined);

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  departments: {},
  roles: {},
  users: {},
  procedures: {},
};

function makeCollectionMock(name: string) {
  return {
    doc: jest.fn((id: string) => ({
      id,
      get: jest.fn(async () => {
        const data = collectionsStore[name]?.[id];
        return {
          exists: Boolean(data),
          id,
          data: () => data,
        };
      }),
      set: jest.fn(async (data: Record<string, unknown>) => {
        collectionsStore[name][id] = data;
      }),
      update: jest.fn(async (data: Record<string, unknown>) => {
        collectionsStore[name][id] = { ...collectionsStore[name][id], ...data };
      }),
      delete: jest.fn(async () => {
        delete collectionsStore[name][id];
      }),
    })),
    where: jest.fn((field: string, op: string, value: unknown) => ({
      limit: jest.fn(() => ({
        get: jest.fn(async () => {
          const entries = Object.entries(collectionsStore[name] || {}).filter(
            ([, doc]) => {
              if (op === "==") return doc?.[field] === value;
              if (op === "array-contains") {
                return (
                  Array.isArray(doc?.[field]) && doc[field].includes(value)
                );
              }
              return false;
            },
          );
          return {
            empty: entries.length === 0,
            docs: entries.map(([id, doc]) => ({ id, data: () => doc })),
          };
        }),
      })),
    })),
  };
}

jest.mock("../config/db", () => ({
  DATABASE_ID: "datacollectionportal",
  db: {
    collection: jest.fn((name: string) => makeCollectionMock(name)),
  },
}));

jest.mock("firebase-admin/auth", () => ({
  getAuth: () => ({
    setCustomUserClaims: mockSetCustomUserClaims,
  }),
}));

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: jest.fn().mockReturnValue("TIMESTAMP"),
  },
}));

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn().mockResolvedValue(undefined),
}));

import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
  createRole,
  updateRole,
  deleteRole,
  updateUserOrgAssignment,
} from "../orgManagement";

describe("Organization, Configurable Roles & Hierarchy Cloud Functions", () => {
  const adminContext = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const repContext = {
    auth: { uid: "rep-1", token: { role: "REP", sessionVersion: 1 } },
  };

  const wrappedCreateDept = testEnv.wrap(createDepartment);
  const wrappedUpdateDept = testEnv.wrap(updateDepartment);
  const wrappedDeleteDept = testEnv.wrap(deleteDepartment);
  const wrappedCreateRole = testEnv.wrap(createRole);
  const wrappedUpdateRole = testEnv.wrap(updateRole);
  const wrappedDeleteRole = testEnv.wrap(deleteRole);
  const wrappedAssignOrg = testEnv.wrap(updateUserOrgAssignment);

  beforeEach(() => {
    jest.clearAllMocks();
    collectionsStore.departments = {};
    collectionsStore.roles = {};
    collectionsStore.procedures = {};
    collectionsStore.users = {
      "admin-1": {
        userId: "admin-1",
        role: "ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
      "mgr-1": {
        userId: "mgr-1",
        role: "SUPERVISOR",
        isActive: true,
        sessionVersion: 1,
        branchId: "B1",
        regionNo: "R1",
      },
      "emp-1": {
        userId: "emp-1",
        role: "REP",
        isActive: true,
        sessionVersion: 1,
        branchId: "B1",
        regionNo: "101",
      },
      "rep-1": {
        userId: "rep-1",
        role: "REP",
        isActive: true,
        sessionVersion: 1,
        branchId: "B1",
        regionNo: "102",
      },
    };
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  describe("Departments CRUD & Hierarchy", () => {
    it("rejects non-admin users", async () => {
      await expect(
        wrappedCreateDept(
          { code: "HR", nameAr: "الموارد البشرية" },
          repContext,
        ),
      ).rejects.toThrow(/Organization admin permission required/i);
    });

    it("creates root and child departments", async () => {
      const root = await wrappedCreateDept(
        {
          code: "COMM",
          nameAr: "التجاري",
          nameEn: "Commercial",
          headUserId: "mgr-1",
        },
        adminContext,
      );
      expect(root).toEqual({ success: true, departmentId: "COMM" });

      const sub = await wrappedCreateDept(
        {
          code: "MERCH",
          nameAr: "الميرشندايزر",
          nameEn: "Merchandising",
          parentDepartmentId: "COMM",
        },
        adminContext,
      );
      expect(sub).toEqual({ success: true, departmentId: "MERCH" });
      expect(collectionsStore.departments.MERCH.parentDepartmentId).toBe(
        "COMM",
      );
    });

    it("prevents circular department hierarchies on update", async () => {
      await wrappedCreateDept({ code: "A", nameAr: "قسم أ" }, adminContext);
      await wrappedCreateDept(
        { code: "B", nameAr: "قسم ب", parentDepartmentId: "A" },
        adminContext,
      );

      await expect(
        wrappedUpdateDept(
          { departmentId: "A", updates: { parentDepartmentId: "B" } },
          adminContext,
        ),
      ).rejects.toThrow(/Circular department hierarchy/i);
    });

    it("blocks deleting a department with sub-departments or assigned users", async () => {
      await wrappedCreateDept({ code: "A", nameAr: "قسم أ" }, adminContext);
      await wrappedCreateDept(
        { code: "B", nameAr: "قسم ب", parentDepartmentId: "A" },
        adminContext,
      );

      await expect(
        wrappedDeleteDept({ departmentId: "A" }, adminContext),
      ).rejects.toThrow(/sub-departments/i);

      await wrappedDeleteDept({ departmentId: "B" }, adminContext);
      expect(collectionsStore.departments.B).toBeUndefined();
    });
  });

  describe("Configurable Custom Roles", () => {
    it("creates, updates, and sanitizes custom role permissions", async () => {
      const res = await wrappedCreateRole(
        {
          code: "MERCH_LEAD",
          nameAr: "قائد ميرشندايزر",
          nameEn: "Merchandising Lead",
          scope: "DEPARTMENT",
          permissions: {
            canApproveRequests: true,
            canViewBi: true,
            injectedFlag: true,
          },
        },
        adminContext,
      );
      expect(res).toEqual({ success: true, roleId: "MERCH_LEAD" });
      const createdPerms = collectionsStore.roles.MERCH_LEAD
        .permissions as Record<string, unknown>;
      expect(createdPerms.canApproveRequests).toBe(true);
      expect(createdPerms.canViewBi).toBe(true);
      expect(createdPerms.injectedFlag).toBeUndefined();

      await wrappedUpdateRole(
        {
          roleId: "MERCH_LEAD",
          updates: { scope: "ALL", permissions: { canExportReports: true } },
        },
        adminContext,
      );
      expect(collectionsStore.roles.MERCH_LEAD.scope).toBe("ALL");
      const updatedPerms = collectionsStore.roles.MERCH_LEAD
        .permissions as Record<string, unknown>;
      expect(updatedPerms.canExportReports).toBe(true);
    });

    it("blocks deleting a role still assigned to employees", async () => {
      await wrappedCreateDept(
        { code: "MERCH", nameAr: "الميرشندايزر" },
        adminContext,
      );
      await wrappedCreateRole(
        {
          code: "BI_USER",
          nameAr: "محلل",
          scope: "ALL",
          permissions: { canViewBi: true },
        },
        adminContext,
      );
      await wrappedAssignOrg(
        {
          targetUserId: "emp-1",
          departmentId: "MERCH",
          managerId: "mgr-1",
          jobTitleAr: "ميرشندايزر أول",
          customRoleIds: ["BI_USER"],
        },
        adminContext,
      );

      await expect(
        wrappedDeleteRole({ roleId: "BI_USER" }, adminContext),
      ).rejects.toThrow(/assigned to employees/i);
    });
  });

  describe("Employee Reporting Hierarchy & Claims Sync", () => {
    it("assigns department, manager, and custom roles and syncs compact org claims", async () => {
      await wrappedCreateDept(
        { code: "HR", nameAr: "الموارد البشرية" },
        adminContext,
      );
      await wrappedCreateRole(
        {
          code: "HR_APPROVER",
          nameAr: "معتمد موارد بشرية",
          scope: "DEPARTMENT",
          permissions: { canApproveRequests: true, canViewBi: true },
        },
        adminContext,
      );

      const res = await wrappedAssignOrg(
        {
          targetUserId: "emp-1",
          departmentId: "HR",
          managerId: "mgr-1",
          jobTitleAr: "أخصائي موارد بشرية",
          customRoleIds: ["HR_APPROVER"],
        },
        adminContext,
      );

      expect(res).toEqual({ success: true });
      expect(collectionsStore.users["emp-1"].departmentId).toBe("HR");
      expect(collectionsStore.users["emp-1"].managerId).toBe("mgr-1");
      expect(mockSetCustomUserClaims).toHaveBeenCalledWith(
        "emp-1",
        expect.objectContaining({
          departmentId: "HR",
          canApprove: true,
          canViewBi: true,
        }),
      );
    });

    it("blocks deleting a department linked to procedures", async () => {
      await wrappedCreateDept(
        { code: "OPS", nameAr: "العمليات" },
        adminContext,
      );
      collectionsStore.procedures["OPS_TICKET"] = {
        procedureId: "OPS_TICKET",
        departmentId: "OPS",
      };

      await expect(
        wrappedDeleteDept({ departmentId: "OPS" }, adminContext),
      ).rejects.toThrow(/linked to procedures/i);
    });

    it("propagates custom claims when a role's permissions change", async () => {
      await wrappedCreateRole(
        {
          code: "PROC_EDITOR",
          nameAr: "محرر إجراءات",
          scope: "DEPARTMENT",
          permissions: { canManageProcedures: false },
        },
        adminContext,
      );
      await wrappedAssignOrg(
        { targetUserId: "emp-1", customRoleIds: ["PROC_EDITOR"] },
        adminContext,
      );
      mockSetCustomUserClaims.mockClear();

      await wrappedUpdateRole(
        {
          roleId: "PROC_EDITOR",
          updates: { permissions: { canManageProcedures: true } },
        },
        adminContext,
      );

      expect(mockSetCustomUserClaims).toHaveBeenCalledWith(
        "emp-1",
        expect.objectContaining({
          canManageProcedures: true,
        }),
      );
    });

    it("rejects circular manager reporting chains", async () => {
      await wrappedAssignOrg(
        { targetUserId: "emp-1", managerId: "mgr-1" },
        adminContext,
      );

      await expect(
        wrappedAssignOrg(
          { targetUserId: "mgr-1", managerId: "emp-1" },
          adminContext,
        ),
      ).rejects.toThrow(/Circular reporting hierarchy/i);
    });
  });
});
