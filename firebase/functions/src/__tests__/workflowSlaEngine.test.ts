import fft from "firebase-functions-test";

const testEnv = fft();
const mockSendNotification = jest.fn().mockResolvedValue(undefined);

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  users: {},
  departments: {},
  workflowInstances: {},
};

function makeCollectionMock(name: string) {
  return {
    doc: jest.fn((id: string) => ({
      id,
      get: jest.fn(async () => {
        const data = collectionsStore[name]?.[id];
        return { exists: Boolean(data), id, data: () => data };
      }),
      update: jest.fn(async (data: Record<string, unknown>) => {
        collectionsStore[name][id] = {
          ...collectionsStore[name][id],
          ...data,
        };
      }),
    })),
    where: jest.fn((field: string, _op: string, value: unknown) => ({
      limit: jest.fn(() => ({
        get: jest.fn(async () => {
          const entries = Object.entries(collectionsStore[name] || {}).filter(
            ([, doc]) => doc?.[field] === value,
          );
          return {
            empty: entries.length === 0,
            docs: entries.map(([id, doc]) => ({
              id,
              data: () => doc,
              ref: {
                update: jest.fn(async (patch: Record<string, unknown>) => {
                  collectionsStore[name][id] = {
                    ...collectionsStore[name][id],
                    ...patch,
                  };
                }),
              },
            })),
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

jest.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: jest.fn().mockReturnValue("TIMESTAMP"),
  },
}));

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../notificationService", () => ({
  sendNotificationInternal: (...args: unknown[]) =>
    mockSendNotification(...args),
}));

import {
  processWorkflowSlaSweep,
  runWorkflowSlaCheckNow,
} from "../workflowSlaEngine";

describe("Phase 2A: Workflow SLA Reminders & Escalation Engine", () => {
  const adminCtx = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const repCtx = {
    auth: { uid: "rep-1", token: { role: "REP", sessionVersion: 1 } },
  };
  const wrappedManualSweep = testEnv.wrap(runWorkflowSlaCheckNow);

  beforeEach(() => {
    jest.clearAllMocks();
    collectionsStore.users = {
      "admin-1": {
        userId: "admin-1",
        role: "ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
      "rep-1": {
        userId: "rep-1",
        role: "REP",
        isActive: true,
        sessionVersion: 1,
      },
      "mgr-1": {
        userId: "mgr-1",
        role: "SUPERVISOR",
        managerId: "dir-1",
        isActive: true,
        sessionVersion: 1,
      },
      "dir-1": {
        userId: "dir-1",
        role: "SUPERVISOR",
        isActive: true,
        sessionVersion: 1,
      },
    };
    collectionsStore.departments = {
      SALES: { departmentId: "SALES", headUserId: "dir-1", isActive: true },
    };
    collectionsStore.workflowInstances = {
      "WF-OVERDUE": {
        instanceId: "WF-OVERDUE",
        referenceNo: "SAL-2026-001",
        procedureTitleAr: "اعتماد خصم",
        procedureTitleEn: "Discount Approval",
        departmentId: "SALES",
        requesterId: "rep-1",
        status: "PendingApproval",
        currentStepIndex: 0,
        currentApproverIds: ["mgr-1"],
        participantIds: ["rep-1", "mgr-1"],
        slaDueAt: "2026-12-20T10:00:00Z",
        approvalStepsSnapshot: [
          {
            stepOrder: 1,
            nameAr: "المدير المباشر",
            nameEn: "Direct Manager",
            approverType: "DIRECT_MANAGER",
            slaHours: 24,
            escalationAction: "ESCALATE_TO_MANAGER",
            escalateAfterHours: 2,
            allowReturnForEdit: true,
            requireCommentOnReject: true,
          },
        ],
        approvalHistory: [],
      },
    };
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("sends overdue reminder and escalates to manager without duplicating on second immediate sweep", async () => {
    const nowMs = Date.parse("2026-12-20T13:00:00Z"); // 3 hours after SLA due
    const first = await processWorkflowSlaSweep(nowMs);

    expect(first).toEqual({
      checked: 1,
      overdue: 1,
      reminded: 1,
      escalated: 1,
    });

    const wf = collectionsStore.workflowInstances["WF-OVERDUE"];
    expect(wf.isOverdue).toBe(true);
    expect(wf.currentApproverIds).toEqual(["mgr-1", "dir-1"]);
    expect(wf.participantIds).toContain("dir-1");
    expect(wf.escalationCount).toBe(1);
    expect((wf.approvalHistory as Array<{ action: string }>)[0].action).toBe(
      "ESCALATED",
    );

    // Second sweep 1 hour later should NOT re-remind (12h cooldown) or re-escalate same step
    const second = await processWorkflowSlaSweep(nowMs + 60 * 60 * 1000);
    expect(second).toEqual({
      checked: 1,
      overdue: 1,
      reminded: 0,
      escalated: 0,
    });
  });

  it("restricts manual SLA sweep callable to Admins / Procedure Managers", async () => {
    await expect(wrappedManualSweep({}, repCtx)).rejects.toThrow(
      /Procedure management permission required/i,
    );

    const res = await wrappedManualSweep({}, adminCtx);
    expect(res.success).toBe(true);
    expect(res.checked).toBe(1);
  });
});
