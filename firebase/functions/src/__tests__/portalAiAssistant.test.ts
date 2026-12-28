import fft from "firebase-functions-test";
import {
  askPortalAssistant,
  detectAssistantIntent,
  buildTier1Response,
  PortalLiveContext,
} from "../portalAiAssistant";

const testEnv = fft();

const stores: Record<string, Map<string, Record<string, unknown>>> = {
  workflowInstances: new Map(),
  requests: new Map(),
  records: new Map(),
  branches: new Map(),
  procedures: new Map(),
  announcements: new Map(),
};

function makeCollection(name: string) {
  const map = stores[name] || (stores[name] = new Map());
  const listDocs = () =>
    Array.from(map.entries()).map(([id, data]) => ({ id, data: () => data }));
  return {
    limit: () => ({
      get: jest.fn(async () => {
        const docs = listDocs();
        return { size: docs.length, empty: docs.length === 0, docs };
      }),
    }),
    where: (field: string, _op: string, val: unknown) => ({
      limit: () => ({
        get: jest.fn(async () => {
          const docs = listDocs().filter((d) => d.data()[field] === val);
          return { size: docs.length, empty: docs.length === 0, docs };
        }),
      }),
    }),
  };
}

jest.mock("../config/db", () => ({
  db: { collection: jest.fn((name: string) => makeCollection(name)) },
}));
jest.mock("../config/appCheck", () => ({ verifyAppCheck: jest.fn() }));
jest.mock("../config/session", () => ({ verifyActiveSession: jest.fn() }));

describe("Phase 5D — Provider-Agnostic Smart AI Copilot (portalAiAssistant)", () => {
  beforeEach(() => {
    for (const s of Object.values(stores)) s.clear();
    delete process.env.GEMINI_API_KEY;
    delete process.env.AI_API_URL;
    delete process.env.AI_API_KEY;
    jest.clearAllMocks();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it("detects Arabic and English intents accurately", () => {
    expect(detectAssistantIntent("لخص الطلبات المتأخرة")).toBe("brief");
    expect(
      detectAssistantIntent("Which branch has lowest store compliance?"),
    ).toBe("merchandising");
    expect(detectAssistantIntent("اكتب تعميم جديد للسلامة المهنية")).toBe(
      "draft_announcement",
    );
    expect(
      detectAssistantIntent("Create a new procedure form for IT laptop"),
    ).toBe("draft_procedure");
  });

  it("answers live merchandising & executive queries out-of-the-box with zero API keys (Tier 1)", async () => {
    stores.branches.set("b1", {
      branchNameAr: "الرياض",
      branchNameEn: "Riyadh",
    });
    stores.branches.set("b2", { branchNameAr: "جدة", branchNameEn: "Jeddah" });
    stores.records.set("r1", { branchId: "b1", recordStatus: "Completed" });
    stores.records.set("r2", { branchId: "b2", recordStatus: "Pending" });
    stores.workflowInstances.set("wf1", {
      instanceId: "wf1",
      referenceNo: "HR-2026-0001",
      procedureTitleAr: "طلب إجازة",
      procedureTitleEn: "Leave Request",
      requesterId: "emp1",
      requesterNameAr: "سارة",
      status: "PendingApproval",
      currentApproverIds: ["admin1"],
      slaDueAt: "2020-01-01T00:00:00.000Z",
    });

    const wrapped = testEnv.wrap(askPortalAssistant);
    const res = await wrapped(
      { prompt: "ما هي الفروع الأقل التزاماً في الميرشندايزنج؟", lang: "ar" },
      { auth: { uid: "admin1", token: { role: "ADMIN" } } },
    );

    expect(res.ok).toBe(true);
    expect(res.provider).toBe("portal-smart-engine");
    expect(res.mode).toBe("merchandising");
    expect(res.answer).toContain("جدة");
    expect(res.answer).toContain("50%");
    expect(Array.isArray(res.actions)).toBe(true);
  });

  it("builds structured announcement & procedure drafts cleanly", () => {
    const sampleCtx: PortalLiveContext = {
      userRole: "ADMIN",
      isOrgWide: true,
      myPendingApprovals: 2,
      totalWorkflows: 5,
      pendingWorkflows: 2,
      overdueWorkflows: [],
      totalCampaigns: 1,
      activeCampaigns: 1,
      totalRecords: 10,
      completedRecords: 8,
      completionRatePct: 80,
      lowestBranches: [],
      publishedProceduresCount: 3,
      publishedAnnouncementsCount: 2,
    };

    const ann = buildTier1Response(
      "Ramadan Working Hours",
      "en",
      "draft_announcement",
      sampleCtx,
    );
    expect(ann.answer).toContain("Ramadan Working Hours");
    expect(ann.actions.some((a) => a.type === "copy_text")).toBe(true);

    const proc = buildTier1Response(
      "Store Out of Stock Alert",
      "en",
      "draft_procedure",
      sampleCtx,
    );
    expect(proc.answer).toContain("Shelf Photo Evidence");
  });
});
