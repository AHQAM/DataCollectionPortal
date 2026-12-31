import fft from "firebase-functions-test";
import {
  deployDepartmentStarterPack,
  STARTER_PACKS,
} from "../starterPacksEngine";

const testEnv = fft();

const stores: Record<string, Map<string, Record<string, unknown>>> = {
  departments: new Map(),
  roles: new Map(),
  procedures: new Map(),
  biAlertRules: new Map(),
  announcements: new Map(),
};

function makeCollection(name: string) {
  const store = stores[name] || (stores[name] = new Map());
  return {
    doc: (id: string) => ({
      id,
      get: jest.fn(async () => ({
        exists: store.has(id),
        id,
        data: () => store.get(id),
      })),
      set: jest.fn(async (data: Record<string, unknown>) => {
        store.set(id, { ...data });
      }),
    }),
  };
}

jest.mock("../config/db", () => ({
  db: { collection: jest.fn((name: string) => makeCollection(name)) },
}));
jest.mock("../config/appCheck", () => ({ verifyAppCheck: jest.fn() }));
jest.mock("../config/session", () => ({ verifyActiveSession: jest.fn() }));
jest.mock("../auditLogger", () => ({ logAuditSafe: jest.fn() }));

describe("Phase 6A — 1-Click Department Starter Packs Engine", () => {
  beforeEach(() => {
    for (const s of Object.values(stores)) s.clear();
    jest.clearAllMocks();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("deploys HR & Merchandising packs idempotently without overwriting existing customized docs", async () => {
    const adminCtx = { auth: { uid: "admin1", token: { role: "ADMIN" } } };
    const wrapped = testEnv.wrap(deployDepartmentStarterPack);

    const first = await wrapped(
      {
        packIds: ["HR_PACK", "MERCHANDISING_PACK"],
        publishProcedures: true,
        includeAnnouncements: true,
        includeBiAlerts: true,
      },
      adminCtx,
    );

    expect(first.success).toBe(true);
    expect(first.created.departments).toBe(2);
    expect(first.created.roles).toBe(4);
    expect(first.created.procedures).toBe(4);
    expect(first.created.biAlerts).toBe(2);
    expect(first.created.announcements).toBe(2);
    expect(stores.procedures.get("MERCH_OOS_ALERT")?.status).toBe("Published");

    // Second run must skip every already-created item (idempotent!)
    const second = await wrapped(
      {
        packIds: ["HR_PACK", "MERCHANDISING_PACK"],
      },
      adminCtx,
    );

    expect(second.created.departments).toBe(0);
    expect(second.created.procedures).toBe(0);
    expect(second.skipped.departments).toBe(2);
    expect(second.skipped.procedures).toBe(4);
    expect(Object.keys(STARTER_PACKS)).toHaveLength(4);
  });

  it("deploys SALES_PACK including the 4 official company procedure templates with preserved field types", async () => {
    const adminCtx = { auth: { uid: "admin1", token: { role: "ADMIN" } } };
    const wrapped = testEnv.wrap(deployDepartmentStarterPack);

    const res = await wrapped(
      {
        packIds: ["SALES_PACK"],
        publishProcedures: true,
      },
      adminCtx,
    );

    expect(res.success).toBe(true);
    expect(res.created.procedures).toBe(6);

    const creditProc = stores.procedures.get("SALES_CREDIT_LIMIT") as {
      fields: Array<{
        fieldKey: string;
        fieldType: string;
        isRequired: boolean;
      }>;
    };
    expect(creditProc).toBeDefined();
    expect(creditProc.fields).toHaveLength(16);
    expect(
      creditProc.fields.find((f) => f.fieldKey === "requested_credit_limit"),
    ).toMatchObject({ fieldType: "currency", isRequired: true });

    const customerDataProc = stores.procedures.get("SALES_CUSTOMER_DATA") as {
      fields: Array<{ fieldKey: string }>;
    };
    expect(customerDataProc).toBeDefined();
    expect(customerDataProc.fields).toHaveLength(26);
    expect(stores.procedures.has("SALES_EXCEPTIONAL_OFFER")).toBe(true);
    expect(stores.procedures.has("SALES_NAFITH_BOND")).toBe(true);
  });

  it("rejects non-admin callers", async () => {
    const wrapped = testEnv.wrap(deployDepartmentStarterPack);
    await expect(
      wrapped(
        { packIds: ["SALES_PACK"] },
        { auth: { uid: "rep1", token: { role: "REP" } } },
      ),
    ).rejects.toThrow(/Admin privileges required/i);
  });
});
