import fft from "firebase-functions-test";

const testEnv = fft();

const collectionsStore: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  users: {},
  records: {},
  workflowInstances: {},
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

import { exportBiDataset } from "../biConnector";

describe("Phase 2C: BI BigQuery / Power BI Export Connector", () => {
  const adminCtx = {
    auth: { uid: "admin-1", token: { role: "ADMIN", sessionVersion: 1 } },
  };
  const repCtx = {
    auth: { uid: "rep-1", token: { role: "REP", sessionVersion: 1 } },
  };
  const wrappedExport = testEnv.wrap(exportBiDataset);

  beforeEach(() => {
    jest.clearAllMocks();
    const nowIso = new Date().toISOString();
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
    };
    collectionsStore.records = {
      "REC-1": {
        recordId: "REC-1",
        requestId: "REQ-1",
        branchId: "B1",
        branchName: "=SUM(A1)",
        recordStatus: "Completed",
        completionPercent: 100,
        submittedAt: nowIso,
        rawData: { facings: 10 },
      },
    };
    collectionsStore.workflowInstances = {
      "WF-1": {
        instanceId: "WF-1",
        referenceNo: "HR-2026-001",
        procedureId: "HR_LEAVE",
        departmentId: "HR",
        requesterId: "rep-1",
        status: "Approved",
        submittedAt: nowIso,
        formData: { days: 3 },
      },
    };
    collectionsStore.analyticsSnapshots = {
      latest: { snapshotId: "latest", generatedAt: nowIso },
      "daily_2026-12-27": {
        snapshotId: "daily_2026-12-27",
        dateKey: "2026-12-27",
        generatedAt: nowIso,
        fieldMetrics: {
          totalRecords: 10,
          completedRecords: 8,
          completionPercent: 80,
        },
        workflowMetrics: {
          totalWorkflows: 4,
          approvedWorkflows: 3,
          slaCompliancePercent: 100,
        },
      },
    };
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("blocks unauthorized REP without canViewBi", async () => {
    await expect(
      wrappedExport({ dataset: "FIELD_RECORDS", format: "NDJSON" }, repCtx),
    ).rejects.toThrow(/BI export permission required/i);
  });

  it("exports BigQuery NDJSON with schema and formula-safe CSV", async () => {
    const ndjsonRes = await wrappedExport(
      { dataset: "WORKFLOW_INSTANCES", format: "NDJSON", dateRangeDays: 30 },
      adminCtx,
    );
    expect(ndjsonRes.success).toBe(true);
    expect(ndjsonRes.rowCount).toBe(1);
    expect(ndjsonRes.fileName).toMatch(/workflow_instances_.*\.ndjson$/);
    expect(Array.isArray(ndjsonRes.bigQuerySchema)).toBe(true);
    const parsedLine = JSON.parse(ndjsonRes.content);
    expect(parsedLine.referenceNo).toBe("HR-2026-001");

    const csvRes = await wrappedExport(
      { dataset: "FIELD_RECORDS", format: "CSV", dateRangeDays: 30 },
      adminCtx,
    );
    expect(csvRes.success).toBe(true);
    expect(csvRes.content).toContain(`"'=SUM(A1)"`);

    const snapRes = await wrappedExport(
      { dataset: "ANALYTICS_SNAPSHOTS", format: "NDJSON", dateRangeDays: 30 },
      adminCtx,
    );
    expect(snapRes.rowCount).toBe(1);
    expect(snapRes.content).toContain("daily_2026-12-27");
  });
});
