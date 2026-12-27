import fft from "firebase-functions-test";

const testEnv = fft();
const mockSendNotification = jest.fn().mockResolvedValue(undefined);

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  users: {},
  roles: {},
  records: {},
  workflowInstances: {},
  procedures: {},
  requests: {},
  analyticsSnapshots: {},
};

function makeCollectionMock(name: string) {
  return {
    doc: jest.fn((id: string) => ({
      id,
      get: jest.fn(async () => {
        const data = collectionsStore[name]?.[id];
        return { exists: Boolean(data), id, data: () => data };
      }),
      set: jest.fn(async (data: Record<string, unknown>) => {
        collectionsStore[name][id] = { ...data };
      }),
    })),
    limit: jest.fn(() => ({
      get: jest.fn(async () => {
        const entries = Object.entries(collectionsStore[name] || {});
        return {
          empty: entries.length === 0,
          docs: entries.map(([id, data]) => ({ id, data: () => data })),
        };
      }),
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

import { sendExecutiveBiDigestNow } from "../biDigestEngine";

describe("Phase 3D: Weekly Executive BI Digest Engine", () => {
  const adminCtx = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const repCtx = {
    auth: { uid: "rep-1", token: { role: "REP", sessionVersion: 1 } },
  };
  const wrappedSendDigest = testEnv.wrap(sendExecutiveBiDigestNow);

  beforeEach(() => {
    jest.clearAllMocks();
    collectionsStore.analyticsSnapshots = {};
    collectionsStore.roles = {
      BI_ANALYST: {
        roleId: "BI_ANALYST",
        isActive: true,
        permissions: { canViewBi: true },
      },
    };
    collectionsStore.users = {
      "admin-1": {
        userId: "admin-1",
        role: "ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
      "sup-1": {
        userId: "sup-1",
        role: "SUPERVISOR",
        isActive: true,
        sessionVersion: 1,
      },
      "analyst-1": {
        userId: "analyst-1",
        role: "REP",
        customRoleIds: ["BI_ANALYST"],
        isActive: true,
        sessionVersion: 1,
      },
      "rep-1": {
        userId: "rep-1",
        role: "REP",
        isActive: true,
        sessionVersion: 1,
      },
    };
    collectionsStore.records = {
      r1: { recordStatus: "Completed", branchId: "B1" },
    };
    collectionsStore.workflowInstances = {
      w1: { status: "Approved", departmentId: "HR" },
    };
    collectionsStore.procedures = { p1: { status: "Published" } };
    collectionsStore.requests = { req1: { status: "Published" } };
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("blocks plain REP and dispatches Executive BI Digest to ADMIN, SUPERVISOR, and BI role holders", async () => {
    await expect(wrappedSendDigest({}, repCtx)).rejects.toThrow(
      /cross-department BI permission required/i,
    );

    const res = await wrappedSendDigest({}, adminCtx);
    expect(res.success).toBe(true);
    expect(res.recipientCount).toBe(3); // admin-1, sup-1, analyst-1 (not plain rep-1)
    expect(res.fieldCompletionPercent).toBe(100);
    expect(mockSendNotification).toHaveBeenCalledTimes(3);
    expect(collectionsStore.analyticsSnapshots.latest_digest).toBeDefined();
  });
});
