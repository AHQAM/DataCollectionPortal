import fft from "firebase-functions-test";
import {
  evaluateStepCondition,
  sanitizeStepCondition,
} from "../config/workflowConditionEngine";
import { applyActiveDelegations } from "../config/workflowResolver";
import {
  saveApprovalDelegation,
  revokeApprovalDelegation,
} from "../delegationManagement";

const testEnv = fft();

interface MockDocSnap {
  id: string;
  exists: boolean;
  data: () => Record<string, unknown> | undefined;
}

const mockStore: Record<string, Record<string, Record<string, unknown>>> = {
  users: {},
  approvalDelegations: {},
};

const mockAuditLogs: unknown[] = [];

jest.mock("../auditLogger", () => ({
  logAuditSafe: jest.fn(async (entry: unknown) => {
    mockAuditLogs.push(entry);
  }),
}));

jest.mock("../config/db", () => ({
  db: {
    collection: jest.fn((colName: string) => ({
      doc: jest.fn((id: string) => ({
        id,
        get: jest.fn(async (): Promise<MockDocSnap> => {
          const col = mockStore[colName] || {};
          const row = col[id];
          return {
            id,
            exists: Boolean(row),
            data: () => row,
          };
        }),
        set: jest.fn(async (payload: Record<string, unknown>) => {
          if (!mockStore[colName]) mockStore[colName] = {};
          mockStore[colName][id] = {
            ...(mockStore[colName][id] || {}),
            ...payload,
          };
        }),
        update: jest.fn(async (payload: Record<string, unknown>) => {
          if (!mockStore[colName]?.[id]) throw new Error("not found");
          mockStore[colName][id] = { ...mockStore[colName][id], ...payload };
        }),
      })),
      where: jest.fn((field: string, _op: string, val: unknown) => {
        const filters: Array<{ field: string; val: unknown }> = [
          { field, val },
        ];
        interface MockQueryChain {
          where: jest.Mock<MockQueryChain, [string, string, unknown]>;
          limit: jest.Mock<MockQueryChain, []>;
          get: jest.Mock<
            Promise<{
              docs: Array<{ id: string; data: () => Record<string, unknown> }>;
            }>,
            []
          >;
        }
        const chain: MockQueryChain = {
          where: jest.fn((f2: string, _op2: string, v2: unknown) => {
            filters.push({ field: f2, val: v2 });
            return chain;
          }),
          limit: jest.fn(() => chain),
          get: jest.fn(async () => {
            const col = mockStore[colName] || {};
            const docs = Object.entries(col)
              .filter(([, row]) => filters.every((f) => row[f.field] === f.val))
              .map(([id, row]) => ({
                id,
                data: () => row,
              }));
            return { docs };
          }),
        };
        return chain;
      }),
    })),
  },
}));

describe("Phase 4A: Conditional Step Routing & OOO Delegation", () => {
  beforeEach(() => {
    mockStore.users = {
      mgr_1: {
        userId: "mgr_1",
        userNameAr: "مدير 1",
        userNameEn: "Mgr 1",
        isActive: true,
      },
      mgr_2: {
        userId: "mgr_2",
        userNameAr: "مدير 2",
        userNameEn: "Mgr 2",
        isActive: true,
      },
      mgr_3: {
        userId: "mgr_3",
        userNameAr: "مدير 3",
        userNameEn: "Mgr 3",
        isActive: true,
      },
    };
    mockStore.approvalDelegations = {};
    mockAuditLogs.length = 0;
  });

  it("evaluates ALL and ANY step conditions across numeric, list, and substring operators", () => {
    const highExpenseCond = sanitizeStepCondition({
      combinator: "ALL",
      rules: [
        { fieldKey: "amount", operator: "gt", value: 5000 },
        { fieldKey: "category", operator: "in", value: "travel, hardware" },
      ],
    });
    expect(
      evaluateStepCondition(highExpenseCond, {
        amount: 6500,
        category: "Travel",
      }),
    ).toBe(true);
    expect(
      evaluateStepCondition(highExpenseCond, {
        amount: 2000,
        category: "Travel",
      }),
    ).toBe(false);

    const anyCond = sanitizeStepCondition({
      combinator: "ANY",
      rules: [
        { fieldKey: "discount_pct", operator: "gte", value: 15 },
        { fieldKey: "notes", operator: "contains", value: "vip" },
      ],
    });
    expect(
      evaluateStepCondition(anyCond, {
        discount_pct: 5,
        notes: "Strategic VIP client",
      }),
    ).toBe(true);
    expect(
      evaluateStepCondition(anyCond, {
        discount_pct: 5,
        notes: "Standard order",
      }),
    ).toBe(false);
  });

  it("resolves active OOO delegations with procedure scoping and cycle protection", async () => {
    const now = Date.now();
    mockStore.approvalDelegations = {
      del_1: {
        delegationId: "del_1",
        delegatorUserId: "mgr_1",
        delegateUserId: "mgr_2",
        startsAt: new Date(now - 3600_000).toISOString(),
        endsAt: new Date(now + 3600_000).toISOString(),
        procedureIds: ["HR_EXPENSE"],
        isActive: true,
      },
      del_2: {
        delegationId: "del_2",
        delegatorUserId: "mgr_2",
        delegateUserId: "mgr_1",
        startsAt: new Date(now - 3600_000).toISOString(),
        endsAt: new Date(now + 3600_000).toISOString(),
        procedureIds: [],
        isActive: true,
      },
    };

    // Matching procedure follows delegation mgr_1 -> mgr_2 and stops before looping back to mgr_1
    const matched = await applyActiveDelegations(["mgr_1"], "HR_EXPENSE", now);
    expect(matched.approverIds).toEqual(["mgr_2"]);
    expect(matched.delegatedFromMap).toEqual({ mgr_2: "mgr_1" });

    // Non-matching procedure keeps original approver mgr_1
    const unmatched = await applyActiveDelegations(["mgr_1"], "HR_LEAVE", now);
    expect(unmatched.approverIds).toEqual(["mgr_1"]);
    expect(unmatched.delegatedFromMap).toEqual({});
  });

  it("saves, blocks circular delegations, and revokes via callables", async () => {
    const now = Date.now();
    const startsAt = new Date(now).toISOString();
    const endsAt = new Date(now + 86400_000).toISOString();

    const wrappedSave = testEnv.wrap(saveApprovalDelegation);
    const wrappedRevoke = testEnv.wrap(revokeApprovalDelegation);

    const createRes = (await wrappedSave({
      data: {
        delegateUserId: "mgr_2",
        startsAt,
        endsAt,
        reason: "Annual leave",
      },
      auth: { uid: "mgr_1", token: { role: "SUPERVISOR" } },
    })) as { success: boolean; delegationId: string };

    expect(createRes.success).toBe(true);
    expect(mockStore.approvalDelegations[createRes.delegationId]).toBeDefined();

    // Circular delegation mgr_2 -> mgr_1 must be rejected
    await expect(
      wrappedSave({
        data: {
          delegateUserId: "mgr_1",
          startsAt,
          endsAt,
        },
        auth: { uid: "mgr_2", token: { role: "SUPERVISOR" } },
      }),
    ).rejects.toThrow(/Circular delegation/);

    // Revoke delegation
    const revokeRes = (await wrappedRevoke({
      data: { delegationId: createRes.delegationId },
      auth: { uid: "mgr_1", token: { role: "SUPERVISOR" } },
    })) as { success: boolean };

    expect(revokeRes.success).toBe(true);
    expect(mockStore.approvalDelegations[createRes.delegationId].isActive).toBe(
      false,
    );
  });
});
