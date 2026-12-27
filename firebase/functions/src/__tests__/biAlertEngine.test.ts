import fft from "firebase-functions-test";
import {
  saveBiAlertRule,
  deleteBiAlertRule,
  evaluateBiAlertRulesInternal,
  isMetricBreached,
} from "../biAlertEngine";

const testEnv = fft();
const mockSendNotification = jest.fn().mockResolvedValue(undefined);

const store: Record<string, Record<string, Record<string, unknown>>> = {
  biAlertRules: {},
  records: {},
  workflowInstances: {},
  responses: {},
  departments: {},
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
        get: jest.fn(async () => {
          const row = store[colName]?.[id];
          return { id, exists: Boolean(row), data: () => row };
        }),
        set: jest.fn(async (data: Record<string, unknown>) => {
          if (!store[colName]) store[colName] = {};
          store[colName][id] = { ...(store[colName][id] || {}), ...data };
        }),
        update: jest.fn(async (data: Record<string, unknown>) => {
          if (!store[colName]?.[id]) return;
          store[colName][id] = { ...store[colName][id], ...data };
        }),
        delete: jest.fn(async () => {
          delete store[colName]?.[id];
        }),
      })),
      where: jest.fn((field: string, _op: string, val: unknown) => ({
        limit: jest.fn(() => ({
          get: jest.fn(async () => {
            const docs = Object.entries(store[colName] || {})
              .filter(([, row]) => row[field] === val)
              .map(([id, row]) => ({
                id,
                data: () => row,
                ref: {
                  update: jest.fn(async (patch: Record<string, unknown>) => {
                    store[colName][id] = { ...store[colName][id], ...patch };
                  }),
                },
              }));
            return { empty: docs.length === 0, docs };
          }),
        })),
      })),
      limit: jest.fn(() => ({
        get: jest.fn(async () => {
          const docs = Object.entries(store[colName] || {}).map(
            ([id, row]) => ({
              id,
              data: () => row,
            }),
          );
          return { empty: docs.length === 0, docs };
        }),
      })),
    })),
  },
}));

describe("Phase 4C: Proactive BI KPI Alert Engine", () => {
  beforeEach(() => {
    store.biAlertRules = {};
    store.records = {
      r1: { recordId: "r1", branchId: "BR1", recordStatus: "Completed" },
      r2: { recordId: "r2", branchId: "BR1", recordStatus: "Pending" },
      r3: { recordId: "r3", branchId: "BR1", recordStatus: "Pending" },
    };
    store.workflowInstances = {};
    store.responses = {};
    store.departments = {
      MERCH: { departmentId: "MERCH", headUserId: "head_merch" },
    };
    mockSendNotification.mockClear();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("evaluates threshold breach helpers accurately", () => {
    expect(isMetricBreached("SLA_COMPLIANCE_BELOW", 78, 85)).toBe(true);
    expect(isMetricBreached("SLA_COMPLIANCE_BELOW", 92, 85)).toBe(false);
    expect(isMetricBreached("OVERDUE_WORKFLOWS_ABOVE", 6, 5)).toBe(true);
    expect(isMetricBreached("FIELD_NUMERIC_ABOVE", 12, 10)).toBe(true);
  });

  it("creates a rule, triggers alert on breach, respects cooldown, and deletes rule", async () => {
    const wrappedSave = testEnv.wrap(saveBiAlertRule);
    const wrappedDelete = testEnv.wrap(deleteBiAlertRule);

    const saveRes = (await wrappedSave({
      data: {
        nameAr: "انخفاض تغطية الفرع",
        nameEn: "Low Branch Coverage",
        metricType: "CAMPAIGN_COMPLETION_BELOW",
        threshold: 60,
        branchId: "BR1",
        departmentId: "MERCH",
        cooldownHours: 12,
        notifyDepartmentHead: true,
      },
      auth: { uid: "admin1", token: { role: "ADMIN" } },
    })) as { success: boolean; ruleId: string };

    expect(saveRes.success).toBe(true);

    // Completion is 1/3 = 33% < 60% -> triggers notifications to admin1 + head_merch
    const now = Date.now();
    const sweep1 = await evaluateBiAlertRulesInternal(now);
    expect(sweep1).toEqual({ evaluated: 1, triggered: 1, skippedCooldown: 0 });
    expect(mockSendNotification).toHaveBeenCalledTimes(2);

    // Second sweep 1 hour later -> skipped due to 12h cooldown
    const sweep2 = await evaluateBiAlertRulesInternal(now + 3600_000);
    expect(sweep2).toEqual({ evaluated: 1, triggered: 0, skippedCooldown: 1 });

    // Delete rule
    const delRes = (await wrappedDelete({
      data: { ruleId: saveRes.ruleId },
      auth: { uid: "admin1", token: { role: "ADMIN" } },
    })) as { success: boolean };
    expect(delRes.success).toBe(true);
    expect(store.biAlertRules[saveRes.ruleId]).toBeUndefined();
  });
});
