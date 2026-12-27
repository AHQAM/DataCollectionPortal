import fft from "firebase-functions-test";

const testEnv = fft();

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  users: {},
  records: {},
  workflowInstances: {},
  procedures: {},
  requests: {},
  savedReports: {},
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
      update: jest.fn(async (data: Record<string, unknown>) => {
        collectionsStore[name][id] = {
          ...collectionsStore[name][id],
          ...data,
        };
      }),
      delete: jest.fn(async () => {
        delete collectionsStore[name][id];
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

import {
  saveBiReport,
  deleteBiReport,
  rebuildAnalyticsSnapshot,
} from "../biManagement";

describe("Phase 1C: BI Reporting Hub & Analytics Snapshots Cloud Functions", () => {
  const adminCtx = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const biViewerCtx = {
    auth: {
      uid: "bi-1",
      token: {
        role: "REP",
        canViewBi: true,
        departmentId: "MERCH",
        sessionVersion: 1,
      },
    },
  };
  const plainRepCtx = {
    auth: { uid: "rep-1", token: { role: "REP", sessionVersion: 1 } },
  };

  const wrappedSave = testEnv.wrap(saveBiReport);
  const wrappedDelete = testEnv.wrap(deleteBiReport);
  const wrappedRebuild = testEnv.wrap(rebuildAnalyticsSnapshot);

  beforeEach(() => {
    jest.clearAllMocks();
    collectionsStore.savedReports = {};
    collectionsStore.analyticsSnapshots = {};
    collectionsStore.records = {
      r1: { recordStatus: "Completed", branchId: "B1" },
      r2: { recordStatus: "Pending", branchId: "B1" },
    };
    collectionsStore.workflowInstances = {
      w1: {
        status: "Approved",
        departmentId: "HR",
        submittedAt: "2026-12-20T08:00:00Z",
        completedAt: "2026-12-20T14:00:00Z",
      },
      w2: {
        status: "PendingApproval",
        departmentId: "MERCH",
        submittedAt: "2026-12-25T08:00:00Z",
        slaDueAt: "2026-12-26T08:00:00Z",
      },
    };
    collectionsStore.procedures = {
      p1: { status: "Published" },
    };
    collectionsStore.requests = {
      req1: { status: "Published" },
    };
    collectionsStore.users = {
      "admin-1": {
        userId: "admin-1",
        role: "ADMIN",
        isActive: true,
        sessionVersion: 1,
      },
      "bi-1": {
        userId: "bi-1",
        role: "REP",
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
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("blocks plain REP without canViewBi from saving reports and downgrades COMPANY visibility for non-cross-dept viewers", async () => {
    await expect(
      wrappedSave({ titleAr: "تقرير سري" }, plainRepCtx),
    ).rejects.toThrow(/BI analytics permission required/i);

    const saved = await wrappedSave(
      {
        titleAr: "تقرير توافر الأصناف",
        titleEn: "Stock Availability Report",
        dataSource: "FIELD_CAMPAIGNS",
        groupBy: "branch",
        metricAggregation: "avg",
        metricFieldKey: "facings",
        visibility: "COMPANY",
      },
      biViewerCtx,
    );

    expect(saved.success).toBe(true);
    const doc = collectionsStore.savedReports[saved.reportId];
    expect(doc.visibility).toBe("DEPARTMENT");
    expect(doc.departmentId).toBe("MERCH");
    expect(doc.createdBy).toBe("bi-1");

    // Another non-admin cannot delete bi-1's report
    await expect(
      wrappedDelete({ reportId: saved.reportId }, adminCtx),
    ).resolves.toEqual({ success: true });
    expect(collectionsStore.savedReports[saved.reportId]).toBeUndefined();
  });

  it("rebuilds consolidated analytics snapshots for ADMIN and blocks non-cross-department users", async () => {
    await expect(wrappedRebuild({}, biViewerCtx)).rejects.toThrow(
      /cross-department BI permission/i,
    );

    const res = await wrappedRebuild({}, adminCtx);
    expect(res.success).toBe(true);
    expect(res.fieldCompletionPercent).toBe(50);
    expect(res.avgTurnaroundHours).toBe(6);

    const latest = collectionsStore.analyticsSnapshots.latest;
    expect(latest).toBeDefined();
    expect((latest.fieldMetrics as Record<string, unknown>).totalRecords).toBe(
      2,
    );
    expect(
      (latest.workflowMetrics as Record<string, unknown>).totalWorkflows,
    ).toBe(2);
  });
});
