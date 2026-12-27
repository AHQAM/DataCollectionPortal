import fft from "firebase-functions-test";
import {
  addWorkflowComment,
  bulkApproveWorkflowInstances,
} from "../workflowEngine";

const testEnv = fft();
const mockSendNotification = jest.fn().mockResolvedValue(undefined);

const store: Record<string, Record<string, Record<string, unknown>>> = {
  users: {},
  workflowInstances: {},
  approvalDelegations: {},
};

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../notificationService", () => ({
  sendNotificationInternal: (...args: unknown[]) =>
    mockSendNotification(...args),
}));

jest.mock("../config/db", () => ({
  db: {
    collection: jest.fn((colName: string) => ({
      doc: jest.fn((id: string) => ({
        id,
        _col: colName,
        get: jest.fn(async () => {
          const row = store[colName]?.[id];
          return { id, exists: Boolean(row), data: () => row };
        }),
      })),
      where: jest.fn(() => ({
        where: jest.fn(() => ({
          limit: jest.fn(() => ({
            get: jest.fn(async () => ({ docs: [] })),
          })),
        })),
      })),
    })),
    runTransaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        get: jest.fn(async (ref: { id: string; _col: string }) => {
          const row = store[ref._col]?.[ref.id];
          return { id: ref.id, exists: Boolean(row), data: () => row };
        }),
        update: jest.fn(
          (
            ref: { id: string; _col: string },
            patch: Record<string, unknown>,
          ) => {
            store[ref._col][ref.id] = { ...store[ref._col][ref.id], ...patch };
          },
        ),
      };
      return fn(tx);
    }),
  },
}));

describe("Phase 4D: Workflow Comments & Bulk Approval", () => {
  beforeEach(() => {
    store.users = {
      emp1: { userId: "emp1", userNameAr: "موظف", userNameEn: "Employee" },
      mgr1: { userId: "mgr1", userNameAr: "مدير", userNameEn: "Manager" },
    };
    store.workflowInstances = {
      "WF-1": {
        instanceId: "WF-1",
        referenceNo: "HR-2026-0001",
        requesterId: "emp1",
        status: "PendingApproval",
        currentStepIndex: 0,
        currentApproverIds: ["mgr1"],
        participantIds: ["emp1", "mgr1"],
        approvalStepsSnapshot: [
          {
            stepOrder: 1,
            nameAr: "المدير",
            nameEn: "Manager",
            approverType: "DIRECT_MANAGER",
          },
        ],
        approvalHistory: [],
        comments: [],
      },
      "WF-2": {
        instanceId: "WF-2",
        referenceNo: "HR-2026-0002",
        requesterId: "emp1",
        status: "PendingApproval",
        currentStepIndex: 0,
        currentApproverIds: ["mgr1"],
        participantIds: ["emp1", "mgr1"],
        approvalStepsSnapshot: [
          {
            stepOrder: 1,
            nameAr: "المدير",
            nameEn: "Manager",
            approverType: "DIRECT_MANAGER",
          },
        ],
        approvalHistory: [],
        comments: [],
      },
    };
    mockSendNotification.mockClear();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("posts an inline workflow comment and notifies the other participants", async () => {
    const wrappedComment = testEnv.wrap(addWorkflowComment);
    const res = (await wrappedComment({
      data: { instanceId: "WF-1", text: "Please attach invoice PDF" },
      auth: { uid: "mgr1", token: { role: "SUPERVISOR" } },
    })) as { success: boolean; comment: { text: string } };

    expect(res.success).toBe(true);
    expect(res.comment.text).toBe("Please attach invoice PDF");
    expect((store.workflowInstances["WF-1"].comments as unknown[]).length).toBe(
      1,
    );
    expect(mockSendNotification).toHaveBeenCalledTimes(1);
  });

  it("bulk approves multiple eligible pending workflows atomically", async () => {
    const wrappedBulk = testEnv.wrap(bulkApproveWorkflowInstances);
    const res = (await wrappedBulk({
      data: { instanceIds: ["WF-1", "WF-2"], comment: "Batch approved" },
      auth: { uid: "mgr1", token: { role: "SUPERVISOR" } },
    })) as { success: boolean; approvedIds: string[]; failed: unknown[] };

    expect(res.success).toBe(true);
    expect(res.approvedIds).toEqual(["WF-1", "WF-2"]);
    expect(res.failed).toEqual([]);
    expect(store.workflowInstances["WF-1"].status).toBe("Approved");
    expect(store.workflowInstances["WF-2"].status).toBe("Approved");
  });
});
