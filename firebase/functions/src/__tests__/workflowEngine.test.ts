import fft from "firebase-functions-test";

const testEnv = fft();

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  departments: {},
  roles: {},
  users: {},
  procedures: {},
  workflowInstances: {},
};

interface MockDocRef {
  __collection: string;
  id: string;
  get: jest.Mock;
  set: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
}

function makeDocRef(collectionName: string, id: string): MockDocRef {
  return {
    __collection: collectionName,
    id,
    get: jest.fn(async () => {
      const data = collectionsStore[collectionName]?.[id];
      return {
        exists: Boolean(data),
        id,
        data: () => data,
      };
    }),
    set: jest.fn(async (data: Record<string, unknown>) => {
      collectionsStore[collectionName][id] = { ...data };
    }),
    update: jest.fn(async (data: Record<string, unknown>) => {
      collectionsStore[collectionName][id] = {
        ...collectionsStore[collectionName][id],
        ...data,
      };
    }),
    delete: jest.fn(async () => {
      delete collectionsStore[collectionName][id];
    }),
  };
}

interface MockQuery {
  where: jest.Mock<MockQuery, [string, string, unknown]>;
  limit: jest.Mock<{ get: jest.Mock }>;
  get: jest.Mock;
}

function makeQueryMock(
  collectionName: string,
  filters: Array<{ field: string; op: string; value: unknown }>,
): MockQuery {
  const execute = async () => {
    const entries = Object.entries(
      collectionsStore[collectionName] || {},
    ).filter(([, doc]) =>
      filters.every(({ field, op, value }) => {
        if (op === "==") return doc?.[field] === value;
        if (op === "array-contains") {
          return Array.isArray(doc?.[field]) && doc[field].includes(value);
        }
        return false;
      }),
    );
    return {
      empty: entries.length === 0,
      docs: entries.map(([id, doc]) => ({ id, data: () => doc })),
    };
  };

  return {
    where: jest.fn((field: string, op: string, value: unknown): MockQuery =>
      makeQueryMock(collectionName, [...filters, { field, op, value }]),
    ),
    limit: jest.fn(() => ({
      get: jest.fn(execute),
    })),
    get: jest.fn(execute),
  };
}

jest.mock("../config/db", () => ({
  DATABASE_ID: "datacollectionportal",
  db: {
    collection: jest.fn((name: string) => ({
      doc: jest.fn((id: string) => makeDocRef(name, id)),
      where: jest.fn((field: string, op: string, value: unknown) =>
        makeQueryMock(name, [{ field, op, value }]),
      ),
    })),
    runTransaction: jest.fn(
      async (callback: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          get: jest.fn(async (ref: MockDocRef) => ref.get()),
          update: jest.fn((ref: MockDocRef, data: Record<string, unknown>) => {
            collectionsStore[ref.__collection][ref.id] = {
              ...collectionsStore[ref.__collection][ref.id],
              ...data,
            };
          }),
          set: jest.fn((ref: MockDocRef, data: Record<string, unknown>) => {
            collectionsStore[ref.__collection][ref.id] = { ...data };
          }),
        };
        return callback(tx);
      },
    ),
  },
}));

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: jest.fn().mockReturnValue("TIMESTAMP"),
    arrayUnion: jest.fn((...items: unknown[]) => items),
  },
}));

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../notificationService", () => ({
  sendNotificationInternal: jest.fn().mockResolvedValue(undefined),
}));

import {
  saveProcedure,
  publishProcedure,
  archiveProcedure,
  deleteProcedure,
} from "../procedureManagement";
import {
  submitWorkflowInstance,
  actOnWorkflowInstance,
  resubmitWorkflowInstance,
  cancelWorkflowInstance,
} from "../workflowEngine";

describe("Phase 1B: Configurable Procedures & Multi-Step Approval Engine", () => {
  const adminCtx = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const empCtx = {
    auth: {
      uid: "emp-1",
      token: { role: "REP", departmentId: "SALES", sessionVersion: 1 },
    },
  };
  const mgrCtx = {
    auth: {
      uid: "mgr-1",
      token: { role: "SUPERVISOR", departmentId: "SALES", sessionVersion: 1 },
    },
  };
  const hrHeadCtx = {
    auth: {
      uid: "hr-head",
      token: { role: "SUPERVISOR", departmentId: "HR", sessionVersion: 1 },
    },
  };
  const otherCtx = {
    auth: {
      uid: "other-1",
      token: { role: "REP", departmentId: "OPS", sessionVersion: 1 },
    },
  };

  const wrappedSaveProc = testEnv.wrap(saveProcedure);
  const wrappedPublishProc = testEnv.wrap(publishProcedure);
  const wrappedArchiveProc = testEnv.wrap(archiveProcedure);
  const wrappedDeleteProc = testEnv.wrap(deleteProcedure);
  const wrappedSubmit = testEnv.wrap(submitWorkflowInstance);
  const wrappedAct = testEnv.wrap(actOnWorkflowInstance);
  const wrappedResubmit = testEnv.wrap(resubmitWorkflowInstance);
  const wrappedCancel = testEnv.wrap(cancelWorkflowInstance);

  beforeEach(() => {
    jest.clearAllMocks();
    collectionsStore.departments = {
      HR: {
        departmentId: "HR",
        code: "HR",
        nameAr: "الموارد البشرية",
        nameEn: "HR",
        headUserId: "hr-head",
        isActive: true,
      },
      SALES: {
        departmentId: "SALES",
        code: "SALES",
        nameAr: "المبيعات",
        nameEn: "Sales",
        headUserId: "mgr-1",
        isActive: true,
      },
    };
    collectionsStore.roles = {};
    collectionsStore.procedures = {};
    collectionsStore.workflowInstances = {};
    collectionsStore.users = {
      "admin-1": {
        userId: "admin-1",
        role: "ADMIN",
        userNameAr: "مدير النظام",
        userNameEn: "Admin",
        isActive: true,
        sessionVersion: 1,
      },
      "emp-1": {
        userId: "emp-1",
        role: "REP",
        userNameAr: "موظف مبيعات",
        userNameEn: "Sales Employee",
        departmentId: "SALES",
        branchId: "B1",
        managerId: "mgr-1",
        isActive: true,
        sessionVersion: 1,
      },
      "mgr-1": {
        userId: "mgr-1",
        role: "SUPERVISOR",
        userNameAr: "مدير المبيعات",
        userNameEn: "Sales Manager",
        departmentId: "SALES",
        branchId: "B1",
        isActive: true,
        sessionVersion: 1,
      },
      "hr-head": {
        userId: "hr-head",
        role: "SUPERVISOR",
        userNameAr: "مدير الموارد البشرية",
        userNameEn: "HR Head",
        departmentId: "HR",
        branchId: "B1",
        isActive: true,
        sessionVersion: 1,
      },
      "other-1": {
        userId: "other-1",
        role: "REP",
        userNameAr: "موظف آخر",
        userNameEn: "Other Employee",
        departmentId: "OPS",
        branchId: "B2",
        isActive: true,
        sessionVersion: 1,
      },
    };
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("blocks non-managers from creating procedures and allows full CRUD lifecycle for admins", async () => {
    await expect(
      wrappedSaveProc(
        {
          code: "HR_LEAVE",
          titleAr: "طلب إجازة",
          fields: [
            {
              fieldKey: "days",
              labelAr: "الأيام",
              fieldType: "integer",
              isRequired: true,
            },
          ],
          approvalSteps: [],
        },
        empCtx,
      ),
    ).rejects.toThrow(/Procedure management permission required/i);

    const saved = await wrappedSaveProc(
      {
        code: "HR_LEAVE",
        departmentId: "HR",
        category: "HR",
        titleAr: "طلب إجازة سنوية",
        titleEn: "Annual Leave Request",
        fields: [
          {
            fieldKey: "days",
            labelAr: "عدد الأيام",
            labelEn: "Days",
            fieldType: "integer",
            isRequired: true,
          },
          {
            fieldKey: "reason",
            labelAr: "السبب",
            labelEn: "Reason",
            fieldType: "textarea",
            isRequired: false,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "موافقة المدير المباشر",
            nameEn: "Direct Manager Approval",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
          {
            stepOrder: 2,
            nameAr: "اعتماد الموارد البشرية",
            nameEn: "HR Head Approval",
            approverType: "DEPARTMENT_HEAD",
            approverDepartmentId: "HR",
            slaHours: 48,
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
        ],
      },
      adminCtx,
    );

    expect(saved.success).toBe(true);
    expect(saved.procedureId).toBe("HR_LEAVE");
    expect(collectionsStore.procedures.HR_LEAVE.status).toBe("Draft");

    await wrappedPublishProc({ procedureId: "HR_LEAVE" }, adminCtx);
    expect(collectionsStore.procedures.HR_LEAVE.status).toBe("Published");

    await wrappedArchiveProc({ procedureId: "HR_LEAVE" }, adminCtx);
    expect(collectionsStore.procedures.HR_LEAVE.status).toBe("Archived");

    await wrappedDeleteProc({ procedureId: "HR_LEAVE" }, adminCtx);
    expect(collectionsStore.procedures.HR_LEAVE).toBeUndefined();
  });

  it("routes multi-step approval (DIRECT_MANAGER -> DEPARTMENT_HEAD -> Approved) and blocks unauthorized approvers", async () => {
    await wrappedSaveProc(
      {
        code: "HR_LEAVE",
        departmentId: "HR",
        titleAr: "طلب إجازة",
        titleEn: "Leave Request",
        fields: [
          {
            fieldKey: "days",
            labelAr: "الأيام",
            labelEn: "Days",
            fieldType: "integer",
            isRequired: true,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "المدير المباشر",
            nameEn: "Direct Manager",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
          {
            stepOrder: 2,
            nameAr: "مدير الموارد البشرية",
            nameEn: "HR Head",
            approverType: "DEPARTMENT_HEAD",
            approverDepartmentId: "HR",
            slaHours: 24,
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
        ],
      },
      adminCtx,
    );
    await wrappedPublishProc({ procedureId: "HR_LEAVE" }, adminCtx);

    // Missing required field should fail
    await expect(
      wrappedSubmit({ procedureId: "HR_LEAVE", formData: {} }, empCtx),
    ).rejects.toThrow(/required/i);

    const submitted = await wrappedSubmit(
      { procedureId: "HR_LEAVE", formData: { days: 5 } },
      empCtx,
    );
    expect(submitted.success).toBe(true);
    expect(submitted.status).toBe("PendingApproval");

    const inst = collectionsStore.workflowInstances[submitted.instanceId];
    expect(inst.currentStepIndex).toBe(0);
    expect(inst.currentApproverIds).toEqual(["mgr-1"]);

    // Unauthorized approver blocked
    await expect(
      wrappedAct(
        { instanceId: submitted.instanceId, action: "APPROVE" },
        otherCtx,
      ),
    ).rejects.toThrow(/not an assigned approver/i);

    // Step 1 approval moves to Step 2 (HR Head)
    const step1Res = await wrappedAct(
      {
        instanceId: submitted.instanceId,
        action: "APPROVE",
        comment: "Approved by manager",
      },
      mgrCtx,
    );
    expect(step1Res.status).toBe("PendingApproval");
    expect(
      collectionsStore.workflowInstances[submitted.instanceId].currentStepIndex,
    ).toBe(1);
    expect(
      collectionsStore.workflowInstances[submitted.instanceId]
        .currentApproverIds,
    ).toEqual(["hr-head"]);

    // Step 2 approval completes workflow
    const step2Res = await wrappedAct(
      { instanceId: submitted.instanceId, action: "APPROVE" },
      hrHeadCtx,
    );
    expect(step2Res.status).toBe("Approved");
    expect(
      collectionsStore.workflowInstances[submitted.instanceId]
        .currentApproverIds,
    ).toEqual([]);

    // Procedure with existing instances cannot be hard-deleted
    await expect(
      wrappedDeleteProc({ procedureId: "HR_LEAVE" }, adminCtx),
    ).rejects.toThrow(/Cannot delete a procedure with existing submissions/i);
  });

  it("supports RETURN -> RESUBMIT, REASSIGN, REJECT (comment required), CANCEL, and 0-step auto-approval", async () => {
    // 0-step auto-approval procedure
    await wrappedSaveProc(
      {
        code: "QUICK_NOTE",
        titleAr: "إشعار سريع",
        titleEn: "Quick Notice",
        fields: [
          {
            fieldKey: "note",
            labelAr: "ملاحظة",
            labelEn: "Note",
            fieldType: "text",
            isRequired: true,
          },
        ],
        approvalSteps: [],
      },
      adminCtx,
    );
    await wrappedPublishProc({ procedureId: "QUICK_NOTE" }, adminCtx);
    const autoRes = await wrappedSubmit(
      { procedureId: "QUICK_NOTE", formData: { note: "Shelf updated" } },
      empCtx,
    );
    expect(autoRes.status).toBe("Approved");

    // 1-step procedure for Return/Resubmit/Reassign/Reject/Cancel
    await wrappedSaveProc(
      {
        code: "DISC_REQ",
        titleAr: "طلب خصم",
        titleEn: "Discount Request",
        fields: [
          {
            fieldKey: "amount",
            labelAr: "المبلغ",
            labelEn: "Amount",
            fieldType: "currency",
            isRequired: true,
          },
        ],
        approvalSteps: [
          {
            stepOrder: 1,
            nameAr: "موافقة المدير",
            nameEn: "Manager Approval",
            approverType: "DIRECT_MANAGER",
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
        ],
      },
      adminCtx,
    );
    await wrappedPublishProc({ procedureId: "DISC_REQ" }, adminCtx);

    const req1 = await wrappedSubmit(
      { procedureId: "DISC_REQ", formData: { amount: 250 } },
      empCtx,
    );

    // Return for edit
    const retRes = await wrappedAct(
      {
        instanceId: req1.instanceId,
        action: "RETURN",
        comment: "Lower amount please",
      },
      mgrCtx,
    );
    expect(retRes.status).toBe("ReturnedForEdit");

    // Requester resubmits with updated formData
    const resubRes = await wrappedResubmit(
      {
        instanceId: req1.instanceId,
        formData: { amount: 150 },
        comment: "Updated to 150",
      },
      empCtx,
    );
    expect(resubRes.status).toBe("PendingApproval");

    // Reassign to hr-head
    await wrappedAct(
      {
        instanceId: req1.instanceId,
        action: "REASSIGN",
        targetApproverId: "hr-head",
      },
      mgrCtx,
    );
    expect(
      collectionsStore.workflowInstances[req1.instanceId].currentApproverIds,
    ).toEqual(["hr-head"]);

    // Reject without comment fails
    await expect(
      wrappedAct({ instanceId: req1.instanceId, action: "REJECT" }, hrHeadCtx),
    ).rejects.toThrow(/A comment is required when rejecting/i);

    // Reject with comment succeeds
    const rejRes = await wrappedAct(
      {
        instanceId: req1.instanceId,
        action: "REJECT",
        comment: "Out of budget",
      },
      hrHeadCtx,
    );
    expect(rejRes.status).toBe("Rejected");

    // Submit a second request and test requester cancel
    const req2 = await wrappedSubmit(
      { procedureId: "DISC_REQ", formData: { amount: 100 } },
      empCtx,
    );
    await expect(
      wrappedCancel({ instanceId: req2.instanceId }, otherCtx),
    ).rejects.toThrow(/Only the requester or admin can cancel/i);

    const cancelRes = await wrappedCancel(
      { instanceId: req2.instanceId, reason: "No longer needed" },
      empCtx,
    );
    expect(cancelRes.status).toBe("Cancelled");
  });
});
