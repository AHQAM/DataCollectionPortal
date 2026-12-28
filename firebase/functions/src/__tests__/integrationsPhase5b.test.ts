import fft from "firebase-functions-test";
import {
  validateWebhookUrl,
  signWebhookPayload,
  saveWebhookSubscription,
  testWebhookSubscription,
  dispatchWebhookEventInternal,
} from "../webhookEngine";
import {
  hashApiKey,
  createApiKey,
  revokeApiKey,
  authenticateApiKey,
} from "../apiKeyManagement";
import { handlePortalApiRequest, buildOpenApiSpec } from "../portalApiGateway";

const testEnv = fft();

interface MockQueryChain {
  where: jest.Mock<MockQueryChain>;
  limit: jest.Mock<MockQueryChain>;
  get: jest.Mock;
}

const mockCollections: Record<string, Map<string, Record<string, unknown>>> = {
  webhookSubscriptions: new Map(),
  webhookSecrets: new Map(),
  webhookDeliveries: new Map(),
  apiKeys: new Map(),
  requests: new Map(),
  records: new Map(),
  responses: new Map(),
  workflowInstances: new Map(),
  procedures: new Map(),
  announcements: new Map(),
  departments: new Map(),
  branches: new Map(),
  roles: new Map(),
  users: new Map(),
  auditLogs: new Map(),
};

function makeCollectionMock(name: string) {
  const store = mockCollections[name] || (mockCollections[name] = new Map());
  return {
    doc: (id: string) => {
      const ref = {
        id,
        get: jest.fn(async () => ({
          exists: store.has(id),
          id,
          data: () => store.get(id),
        })),
        set: jest.fn(async (data: Record<string, unknown>) => {
          store.set(id, { ...data });
        }),
        update: jest.fn(async (patch: Record<string, unknown>) => {
          const prev = store.get(id) || {};
          store.set(id, { ...prev, ...patch });
        }),
        delete: jest.fn(async () => {
          store.delete(id);
        }),
      };
      return ref;
    },
    where: (field: string, _op: string, val: unknown) => {
      const filters: Array<[string, unknown]> = [[field, val]];
      const chain: MockQueryChain = {
        where: jest.fn((f: string, _o: string, v: unknown) => {
          filters.push([f, v]);
          return chain;
        }),
        limit: jest.fn(() => chain),
        get: jest.fn(async () => {
          const docs = Array.from(store.entries())
            .filter(([, data]) => filters.every(([f, v]) => data[f] === v))
            .map(([id, data]) => ({
              id,
              data: () => data,
              ref: {
                update: jest.fn(async (patch: Record<string, unknown>) => {
                  store.set(id, { ...data, ...patch });
                }),
              },
            }));
          return { empty: docs.length === 0, size: docs.length, docs };
        }),
      };
      return chain;
    },
    limit: () => ({
      get: jest.fn(async () => {
        const docs = Array.from(store.entries()).map(([id, data]) => ({
          id,
          data: () => data,
        }));
        return { empty: docs.length === 0, size: docs.length, docs };
      }),
    }),
  };
}

jest.mock("../config/db", () => ({
  db: {
    collection: jest.fn((name: string) => makeCollectionMock(name)),
  },
}));

jest.mock("../config/appCheck", () => ({ verifyAppCheck: jest.fn() }));
jest.mock("../config/session", () => ({ verifyActiveSession: jest.fn() }));
jest.mock("../auditLogger", () => ({ logAuditSafe: jest.fn() }));

describe("Phase 5B — Open Integrations Hub (Webhooks, API Keys & OpenAPI Gateway)", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    for (const store of Object.values(mockCollections)) {
      store.clear();
    }
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
    testEnv.cleanup();
  });

  describe("Webhook SSRF Guard & HMAC-SHA256 Signing", () => {
    it("accepts public HTTPS webhook URLs and rejects insecure/internal targets", () => {
      expect(validateWebhookUrl("https://hooks.n8n.example.com/portal")).toBe(
        "https://hooks.n8n.example.com/portal",
      );

      const blocked = [
        "http://hooks.example.com/test",
        "https://localhost/hook",
        "https://127.0.0.1/hook",
        "https://169.254.169.254/latest/meta-data",
        "https://10.0.0.5/internal",
        "https://192.168.1.10/hook",
        "https://service.internal/webhook",
        "https://user:pass@hooks.example.com/hook",
        "https://[::1]/hook",
      ];

      for (const bad of blocked) {
        expect(() => validateWebhookUrl(bad)).toThrow();
      }
    });

    it("produces deterministic sha256= HMAC signatures", () => {
      const sig1 = signWebhookPayload(
        "whsec_secret",
        "2026-12-28T00:00:00Z",
        '{"ok":true}',
      );
      const sig2 = signWebhookPayload(
        "whsec_secret",
        "2026-12-28T00:00:00Z",
        '{"ok":true}',
      );
      const sig3 = signWebhookPayload(
        "whsec_other",
        "2026-12-28T00:00:00Z",
        '{"ok":true}',
      );

      expect(sig1).toMatch(/^sha256=[a-f0-9]{64}$/);
      expect(sig1).toBe(sig2);
      expect(sig1).not.toBe(sig3);
    });

    it("creates webhook, stores secret only in webhookSecrets, and delivers signed ping", async () => {
      const fetchMock = jest.fn(async () => ({
        ok: true,
        status: 200,
        statusText: "OK",
      })) as unknown as typeof fetch;
      global.fetch = fetchMock;

      const adminCtx = { auth: { uid: "admin1", token: { role: "ADMIN" } } };
      const wrappedSave = testEnv.wrap(saveWebhookSubscription);
      const created = await wrappedSave(
        {
          name: "n8n Approvals Hook",
          url: "https://hooks.example.org/approvals",
          events: ["workflow.submitted", "workflow.approved"],
        },
        adminCtx,
      );

      expect(created.success).toBe(true);
      expect(created.signingSecret).toMatch(/^whsec_/);

      // Raw secret must NOT exist in client-readable webhookSubscriptions
      const storedSub = mockCollections.webhookSubscriptions.get(
        created.webhookId,
      );
      expect(storedSub?.secret).toBeUndefined();
      expect(storedSub?.secretHint).toMatch(/^whsec_••••/);
      expect(
        mockCollections.webhookSecrets.get(created.webhookId)?.secret,
      ).toBe(created.signingSecret);

      // Test ping
      const wrappedTest = testEnv.wrap(testWebhookSubscription);
      const pingRes = await wrappedTest(
        { webhookId: created.webhookId },
        adminCtx,
      );
      expect(pingRes.success).toBe(true);
      expect(pingRes.statusCode).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(mockCollections.webhookDeliveries.size).toBe(1);

      // Event dispatch
      const dispatchRes = await dispatchWebhookEventInternal(
        "workflow.submitted",
        {
          instanceId: "WF-1",
        },
      );
      expect(dispatchRes.dispatched).toBe(1);
      expect(dispatchRes.succeeded).toBe(1);
    });
  });

  describe("Scoped API Keys & OpenAPI 3.1 REST Gateway", () => {
    it("creates SHA-256 hashed API key, enforces scopes, and supports revocation", async () => {
      const adminCtx = { auth: { uid: "admin1", token: { role: "ADMIN" } } };
      const wrappedCreate = testEnv.wrap(createApiKey);
      const created = await wrappedCreate(
        {
          name: "MCP AI Assistant",
          scopes: ["read:bi", "read:merchandising"],
          expiresInDays: 90,
        },
        adminCtx,
      );

      expect(created.rawKey).toMatch(/^dcp_live_/);
      const stored = mockCollections.apiKeys.get(created.keyId);
      expect(stored?.keyHash).toBe(hashApiKey(created.rawKey));
      expect(stored?.rawKey).toBeUndefined();

      // Authorized scope succeeds
      const okAuth = await authenticateApiKey(
        { authorization: `Bearer ${created.rawKey}` },
        "read:bi",
      );
      expect(okAuth.ok).toBe(true);

      // Missing scope returns 403
      const forbiddenAuth = await authenticateApiKey(
        { authorization: `Bearer ${created.rawKey}` },
        "write:workflows",
      );
      expect(forbiddenAuth.ok).toBe(false);
      expect(forbiddenAuth.status).toBe(403);

      // Revocation blocks immediately
      const wrappedRevoke = testEnv.wrap(revokeApiKey);
      await wrappedRevoke({ keyId: created.keyId }, adminCtx);

      const revokedAuth = await authenticateApiKey(
        { authorization: `Bearer ${created.rawKey}` },
        "read:bi",
      );
      expect(revokedAuth.ok).toBe(false);
      expect(revokedAuth.status).toBe(401);
    });

    it("serves OpenAPI 3.1 spec publicly and protects KPI endpoint with Bearer scope", async () => {
      const makeRes = () => {
        let statusCode = 200;
        let payload: unknown = null;
        const res = {
          status: (code: number) => {
            statusCode = code;
            return res;
          },
          json: (body: unknown) => {
            payload = body;
          },
          getStatus: () => statusCode,
          getBody: () => payload as Record<string, unknown>,
        };
        return res;
      };

      // OpenAPI spec is public
      const specRes = makeRes();
      await handlePortalApiRequest(
        {
          method: "GET",
          path: "/v1/openapi.json",
          headers: { host: "api.portal.test" },
        },
        specRes,
      );
      expect(specRes.getStatus()).toBe(200);
      expect(specRes.getBody().openapi).toBe("3.1.0");
      expect(buildOpenApiSpec("https://example.com").paths).toBeDefined();

      // Unauthenticated KPI call returns 401
      const unauthRes = makeRes();
      await handlePortalApiRequest(
        { method: "GET", path: "/v1/kpi-summary", headers: {} },
        unauthRes,
      );
      expect(unauthRes.getStatus()).toBe(401);

      // Authenticated KPI call returns summary
      const rawKey = "dcp_live_testkey1234567890abcdef";
      mockCollections.apiKeys.set("KEY-1", {
        keyId: "KEY-1",
        name: "BI Key",
        keyPrefix: rawKey.slice(0, 16),
        keyHash: hashApiKey(rawKey),
        scopes: ["read:bi"],
        isActive: true,
      });
      mockCollections.records.set("REC-1", { recordStatus: "Completed" });
      mockCollections.records.set("REC-2", { recordStatus: "Pending" });

      const kpiRes = makeRes();
      await handlePortalApiRequest(
        {
          method: "GET",
          path: "/v1/kpi-summary",
          headers: { authorization: `Bearer ${rawKey}` },
        },
        kpiRes,
      );
      expect(kpiRes.getStatus()).toBe(200);
      expect(kpiRes.getBody().ok).toBe(true);
      const summary = kpiRes.getBody().summary as Record<string, number>;
      expect(summary.totalRecords).toBe(2);
      expect(summary.completedRecords).toBe(1);
      expect(summary.completionRatePct).toBe(50);
    });
  });
});
