import { onRequest } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { authenticateApiKey, ApiKeyScope } from "./apiKeyManagement";
import {
  ApprovalStepDefinition,
  ProcedureField,
  computeSlaDueAt,
  resolveStepApproversWithDelegations,
  validateFormDataAgainstFields,
} from "./config/workflowResolver";
import { evaluateStepCondition } from "./config/workflowConditionEngine";
import { dispatchWebhookEventInternal } from "./webhookEngine";
import { logAuditSafe } from "./auditLogger";

export interface PortalApiRequest {
  method: string;
  path?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
  body?: unknown;
}

export interface PortalApiResponse {
  status: (code: number) => PortalApiResponse;
  json: (payload: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

function normalizePath(req: PortalApiRequest): string {
  const raw = req.path || (req.url ? req.url.split("?")[0] : "/");
  let cleaned = raw.replace(/\/+$/, "") || "/";
  if (cleaned.startsWith("/portalApi/")) {
    cleaned = cleaned.slice("/portalApi".length);
  }
  return cleaned;
}

function parseLimit(raw: unknown, fallback = 50, max = 200): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.round(n), max);
}

export function buildOpenApiSpec(baseUrl: string): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: {
      title: "Company Operations & BI Portal API",
      version: "4.0.0",
      description:
        "Universal OpenAPI 3.1 gateway for AI tools (MCP, ChatGPT Actions, Gemini, Claude), automation platforms (n8n, Zapier, Make, Power Automate), and BI connectors.",
    },
    servers: [{ url: baseUrl }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Scoped Portal API Key (`dcp_live_...`)",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    paths: {
      "/v1/health": {
        get: {
          operationId: "getPortalHealth",
          summary: "Check Portal API health status",
          security: [],
          responses: { "200": { description: "Portal API is healthy" } },
        },
      },
      "/v1/kpi-summary": {
        get: {
          operationId: "getCompanyKpiSummary",
          summary: "Get live company-wide operational & BI KPIs",
          description: "Requires scope: read:bi",
          responses: { "200": { description: "KPI summary JSON" } },
        },
      },
      "/v1/merchandising/scorecard": {
        get: {
          operationId: "getMerchandisingScorecard",
          summary: "Get merchandiser store compliance scorecard",
          description: "Requires scope: read:merchandising",
          parameters: [
            { name: "branchId", in: "query", schema: { type: "string" } },
            { name: "requestId", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Store compliance scorecard" } },
        },
      },
      "/v1/workflows": {
        get: {
          operationId: "listWorkflows",
          summary: "List internal approval workflow instances",
          description: "Requires scope: read:workflows",
          parameters: [
            { name: "status", in: "query", schema: { type: "string" } },
            { name: "departmentId", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Workflow instances list" } },
        },
        post: {
          operationId: "submitWorkflow",
          summary: "Submit a new workflow instance for a published procedure",
          description: "Requires scope: write:workflows",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["procedureId", "formData"],
                  properties: {
                    procedureId: { type: "string" },
                    requesterId: { type: "string" },
                    comment: { type: "string" },
                    formData: { type: "object" },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Workflow submitted" } },
        },
      },
      "/v1/procedures": {
        get: {
          operationId: "listPublishedProcedures",
          summary: "List published internal procedures & form schemas",
          description: "Requires scope: read:workflows",
          responses: { "200": { description: "Published procedures catalog" } },
        },
      },
      "/v1/announcements": {
        get: {
          operationId: "listAnnouncements",
          summary: "List published company announcements & circulars",
          description: "Requires scope: read:announcements",
          parameters: [
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Announcements list" } },
        },
      },
      "/v1/departments": {
        get: {
          operationId: "getOrganizationStructure",
          summary: "List departments, branches, and custom roles",
          description: "Requires scope: read:org",
          responses: { "200": { description: "Organization structure JSON" } },
        },
      },
    },
  };
}

async function requireScope(
  req: PortalApiRequest,
  res: PortalApiResponse,
  scope: ApiKeyScope,
) {
  const auth = await authenticateApiKey(req.headers || {}, scope);
  if (!auth.ok) {
    res.status(auth.status || 401).json({ ok: false, error: auth.error });
    return null;
  }
  return auth.keyDoc!;
}

export async function handlePortalApiRequest(
  req: PortalApiRequest,
  res: PortalApiResponse,
): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  const path = normalizePath(req);
  const query = req.query || {};

  if (method === "OPTIONS") {
    res.status(204).json({});
    return;
  }

  // Public health endpoint
  if (method === "GET" && (path === "/" || path === "/v1/health")) {
    res.status(200).json({
      ok: true,
      service: "Company Operations & BI Portal API",
      version: "4.0",
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Public OpenAPI 3.1 specification
  if (method === "GET" && path === "/v1/openapi.json") {
    const hostHeader = req.headers["host"];
    const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
    const baseUrl = host
      ? `https://${host}`
      : "https://us-central1-landsurvey-ebb3b.cloudfunctions.net/portalApi";
    res.status(200).json(buildOpenApiSpec(baseUrl));
    return;
  }

  try {
    // 1. GET /v1/kpi-summary
    if (method === "GET" && path === "/v1/kpi-summary") {
      if (!(await requireScope(req, res, "read:bi"))) return;
      const [
        requestsSnap,
        recordsSnap,
        workflowsSnap,
        deptsSnap,
        branchesSnap,
        usersSnap,
      ] = await Promise.all([
        db.collection("requests").limit(300).get(),
        db.collection("records").limit(2000).get(),
        db.collection("workflowInstances").limit(1000).get(),
        db.collection("departments").limit(200).get(),
        db.collection("branches").limit(200).get(),
        db.collection("users").limit(1000).get(),
      ]);

      const nowMs = Date.now();
      const totalRecords = recordsSnap.size;
      const completedRecords = recordsSnap.docs.filter((d) => {
        const s = d.data().recordStatus;
        return s === "Completed" || s === "Submitted";
      }).length;

      const wfDocs = workflowsSnap.docs.map((d) => d.data());
      const pendingWorkflows = wfDocs.filter(
        (w) => w.status === "PendingApproval",
      );
      const overdueWorkflows = pendingWorkflows.filter(
        (w) => typeof w.slaDueAt === "string" && Date.parse(w.slaDueAt) < nowMs,
      );
      const approvedWorkflows = wfDocs.filter((w) => w.status === "Approved");

      res.status(200).json({
        ok: true,
        generatedAt: new Date().toISOString(),
        summary: {
          activeCampaigns: requestsSnap.docs.filter(
            (d) => d.data().status === "Published",
          ).length,
          totalCampaigns: requestsSnap.size,
          totalRecords,
          completedRecords,
          completionRatePct:
            totalRecords > 0
              ? Math.round((completedRecords / totalRecords) * 100)
              : 0,
          totalWorkflows: wfDocs.length,
          pendingWorkflows: pendingWorkflows.length,
          overdueWorkflows: overdueWorkflows.length,
          approvedWorkflows: approvedWorkflows.length,
          slaCompliancePct:
            pendingWorkflows.length > 0
              ? Math.round(
                  ((pendingWorkflows.length - overdueWorkflows.length) /
                    pendingWorkflows.length) *
                    100,
                )
              : 100,
          departmentsCount: deptsSnap.size,
          branchesCount: branchesSnap.size,
          activeUsersCount: usersSnap.docs.filter(
            (d) => d.data().isActive !== false,
          ).length,
        },
      });
      return;
    }

    // 2. GET /v1/merchandising/scorecard
    if (method === "GET" && path === "/v1/merchandising/scorecard") {
      if (!(await requireScope(req, res, "read:merchandising"))) return;
      const branchFilter =
        typeof query.branchId === "string" ? query.branchId.trim() : "";
      const requestFilter =
        typeof query.requestId === "string" ? query.requestId.trim() : "";
      const limit = parseLimit(query.limit, 100, 500);

      const [recordsSnap, responsesSnap] = await Promise.all([
        db.collection("records").limit(2000).get(),
        db.collection("responses").limit(2000).get(),
      ]);

      const responseByRecord = new Map<string, Record<string, unknown>>();
      for (const d of responsesSnap.docs) {
        const data = d.data();
        const recId = String(data.recordId || d.id);
        responseByRecord.set(
          recId,
          (data.data || data.answers || {}) as Record<string, unknown>,
        );
      }

      const rows = recordsSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
        .filter((r) => {
          if (branchFilter && r.branchId !== branchFilter) return false;
          if (requestFilter && r.requestId !== requestFilter) return false;
          return true;
        })
        .slice(0, limit)
        .map((r) => {
          const recId = String(r.recordId || r.id);
          const ans = responseByRecord.get(recId) || {};
          const values = Object.values(ans);
          const hasGps = values.some(
            (v) =>
              (typeof v === "string" && /^-?\d+\.\d+,\s*-?\d+\.\d+/.test(v)) ||
              (v !== null &&
                typeof v === "object" &&
                "lat" in (v as Record<string, unknown>)),
          );
          const hasPhoto = values.some(
            (v) =>
              typeof v === "string" &&
              (v.startsWith("https://firebasestorage") ||
                v.startsWith("data:image/")),
          );
          const isCompleted =
            r.recordStatus === "Completed" || r.recordStatus === "Submitted";
          return {
            recordId: recId,
            storeCode: r.targetId || recId,
            storeName: r.targetName || r.targetId || recId,
            branchId: r.branchId || null,
            requestId: r.requestId || null,
            status: r.recordStatus || "Pending",
            isCompleted,
            hasGps,
            hasPhoto,
            complianceScore:
              (isCompleted ? 50 : 0) + (hasGps ? 25 : 0) + (hasPhoto ? 25 : 0),
          };
        });

      const avgScore =
        rows.length > 0
          ? Math.round(
              rows.reduce((acc, r) => acc + r.complianceScore, 0) / rows.length,
            )
          : 0;

      res.status(200).json({
        ok: true,
        count: rows.length,
        avgComplianceScore: avgScore,
        stores: rows,
      });
      return;
    }

    // 3. GET /v1/workflows
    if (method === "GET" && path === "/v1/workflows") {
      if (!(await requireScope(req, res, "read:workflows"))) return;
      const statusFilter =
        typeof query.status === "string" ? query.status.trim() : "";
      const deptFilter =
        typeof query.departmentId === "string" ? query.departmentId.trim() : "";
      const limit = parseLimit(query.limit, 50, 200);

      const snap = await db.collection("workflowInstances").limit(500).get();
      const items = snap.docs
        .map((d) => d.data())
        .filter((w) => {
          if (statusFilter && w.status !== statusFilter) return false;
          if (deptFilter && w.departmentId !== deptFilter) return false;
          return true;
        })
        .sort((a, b) =>
          String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
        )
        .slice(0, limit)
        .map((w) => ({
          instanceId: w.instanceId,
          referenceNo: w.referenceNo,
          procedureId: w.procedureId,
          procedureTitleAr: w.procedureTitleAr,
          procedureTitleEn: w.procedureTitleEn,
          departmentId: w.departmentId || null,
          requesterId: w.requesterId,
          requesterNameAr: w.requesterNameAr,
          requesterNameEn: w.requesterNameEn,
          status: w.status,
          currentStepIndex: w.currentStepIndex,
          currentApproverIds: w.currentApproverIds || [],
          slaDueAt: w.slaDueAt || null,
          formData: w.formData || {},
          createdAt: w.createdAt,
          completedAt: w.completedAt || null,
        }));

      res.status(200).json({ ok: true, count: items.length, workflows: items });
      return;
    }

    // 4. POST /v1/workflows
    if (method === "POST" && path === "/v1/workflows") {
      const keyDoc = await requireScope(req, res, "write:workflows");
      if (!keyDoc) return;

      const body =
        req.body && typeof req.body === "object"
          ? (req.body as Record<string, unknown>)
          : {};
      const procedureId =
        typeof body.procedureId === "string" ? body.procedureId.trim() : "";
      if (!procedureId) {
        res.status(400).json({ ok: false, error: "procedureId is required." });
        return;
      }

      const procDoc = await db.collection("procedures").doc(procedureId).get();
      if (!procDoc.exists) {
        res.status(404).json({ ok: false, error: "Procedure not found." });
        return;
      }
      const proc = procDoc.data()!;
      if (proc.status !== "Published") {
        res
          .status(409)
          .json({ ok: false, error: "Procedure is not published." });
        return;
      }

      const requesterId =
        typeof body.requesterId === "string" && body.requesterId.trim()
          ? body.requesterId.trim()
          : `API:${keyDoc.keyId}`;
      const userDoc = !requesterId.startsWith("API:")
        ? await db.collection("users").doc(requesterId).get()
        : null;
      const userData: Record<string, unknown> =
        userDoc && userDoc.exists
          ? (userDoc.data() as Record<string, unknown>)
          : {
              userId: requesterId,
              userNameAr: `تكامل API (${keyDoc.name})`,
              userNameEn: `API Integration (${keyDoc.name})`,
              departmentId: proc.departmentId || null,
              branchId: null,
            };

      const fields: ProcedureField[] = Array.isArray(proc.fields)
        ? proc.fields
        : [];
      const approvalSteps: ApprovalStepDefinition[] = Array.isArray(
        proc.approvalSteps,
      )
        ? proc.approvalSteps
        : [];

      const validFormData = validateFormDataAgainstFields(
        body.formData || {},
        fields,
      );
      const nowIso = new Date().toISOString();

      let matchedIndex: number | null = null;
      for (let i = 0; i < approvalSteps.length; i++) {
        if (evaluateStepCondition(approvalSteps[i].condition, validFormData)) {
          matchedIndex = i;
          break;
        }
      }

      let status: "PendingApproval" | "Approved" = "Approved";
      let currentApproverIds: string[] = [];
      let delegatedFromMap: Record<string, string> = {};
      let slaDueAt: string | null = null;
      let currentStepIndex = approvalSteps.length;

      if (matchedIndex !== null) {
        const targetStep = approvalSteps[matchedIndex];
        const resolved = await resolveStepApproversWithDelegations(
          targetStep,
          userData,
          proc.departmentId || null,
          proc.procedureId || procDoc.id,
        );
        if (resolved.approverIds.length > 0) {
          currentApproverIds = resolved.approverIds;
          delegatedFromMap = resolved.delegatedFromMap;
          currentStepIndex = matchedIndex;
          status = "PendingApproval";
          slaDueAt = computeSlaDueAt(targetStep.slaHours);
        }
      }

      const instanceId = `WF-${uuidv4().substring(0, 10).toUpperCase()}`;
      const referenceNo = `${proc.code || "PROC"}-${new Date().getFullYear()}-${instanceId.slice(-6)}`;
      const requesterNameAr = String(userData.userNameAr || requesterId);
      const requesterNameEn = String(userData.userNameEn || requesterNameAr);

      await db
        .collection("workflowInstances")
        .doc(instanceId)
        .set({
          instanceId,
          referenceNo,
          procedureId: proc.procedureId || procDoc.id,
          procedureCode: proc.code || procDoc.id,
          procedureTitleAr: proc.titleAr || "",
          procedureTitleEn: proc.titleEn || proc.titleAr || "",
          procedureVersion: proc.schemaVersion || 1,
          departmentId: proc.departmentId || userData.departmentId || null,
          branchId: userData.branchId || null,
          requesterId,
          requesterNameAr,
          requesterNameEn,
          requesterDepartmentId: userData.departmentId || null,
          status,
          formData: validFormData,
          attachments: [],
          fieldsSnapshot: fields,
          approvalStepsSnapshot: approvalSteps,
          currentStepIndex,
          currentApproverIds,
          delegatedFromMap,
          participantIds: Array.from(
            new Set([
              requesterId,
              ...currentApproverIds,
              ...Object.values(delegatedFromMap),
            ]),
          ),
          slaDueAt,
          approvalHistory: [
            {
              stepIndex: -1,
              stepNameAr: "تقديم عبر API",
              stepNameEn: "Submitted via API",
              actorId: requesterId,
              actorNameAr: requesterNameAr,
              actorNameEn: requesterNameEn,
              action: "SUBMITTED",
              comment:
                typeof body.comment === "string"
                  ? body.comment.trim().slice(0, 1000)
                  : "",
              timestamp: nowIso,
            },
          ],
          createdAt: nowIso,
          submittedAt: nowIso,
          completedAt: status === "Approved" ? nowIso : null,
          updatedAt: FieldValue.serverTimestamp(),
        });

      await Promise.allSettled([
        dispatchWebhookEventInternal("workflow.submitted", {
          instanceId,
          referenceNo,
          procedureId: procDoc.id,
          status,
          requesterId,
          source: "portalApi",
        }),
        logAuditSafe({
          userId: requesterId,
          userRole: "API_KEY",
          action: "WORKFLOW_SUBMITTED_VIA_API",
          entityType: "WORKFLOW",
          entityId: instanceId,
          details: { keyId: keyDoc.keyId, procedureId: procDoc.id, status },
        }),
      ]);

      res.status(201).json({ ok: true, instanceId, referenceNo, status });
      return;
    }

    // 5. GET /v1/procedures
    if (method === "GET" && path === "/v1/procedures") {
      if (!(await requireScope(req, res, "read:workflows"))) return;
      const snap = await db
        .collection("procedures")
        .where("status", "==", "Published")
        .limit(200)
        .get();
      const procedures = snap.docs.map((d) => {
        const p = d.data();
        return {
          procedureId: p.procedureId || d.id,
          code: p.code || d.id,
          titleAr: p.titleAr,
          titleEn: p.titleEn,
          category: p.category,
          departmentId: p.departmentId || null,
          fields: p.fields || [],
          approvalStepsCount: Array.isArray(p.approvalSteps)
            ? p.approvalSteps.length
            : 0,
        };
      });
      res.status(200).json({ ok: true, count: procedures.length, procedures });
      return;
    }

    // 6. GET /v1/announcements
    if (method === "GET" && path === "/v1/announcements") {
      if (!(await requireScope(req, res, "read:announcements"))) return;
      const category =
        typeof query.category === "string" ? query.category.trim() : "";
      const limit = parseLimit(query.limit, 50, 200);
      const snap = await db
        .collection("announcements")
        .where("status", "==", "Published")
        .limit(200)
        .get();
      const items = snap.docs
        .map((d) => d.data())
        .filter((a) => !category || a.category === category)
        .slice(0, limit)
        .map((a) => ({
          announcementId: a.announcementId,
          titleAr: a.titleAr,
          titleEn: a.titleEn,
          bodyAr: a.bodyAr,
          bodyEn: a.bodyEn,
          category: a.category,
          priority: a.priority,
          requireAcknowledgement: Boolean(a.requireAcknowledgement),
          ackCount: a.ackCount || 0,
          publishedAt: a.publishedAt || a.createdAt,
        }));
      res
        .status(200)
        .json({ ok: true, count: items.length, announcements: items });
      return;
    }

    // 7. GET /v1/departments
    if (method === "GET" && path === "/v1/departments") {
      if (!(await requireScope(req, res, "read:org"))) return;
      const [deptsSnap, branchesSnap, rolesSnap] = await Promise.all([
        db.collection("departments").limit(200).get(),
        db.collection("branches").limit(200).get(),
        db.collection("roles").limit(200).get(),
      ]);
      res.status(200).json({
        ok: true,
        departments: deptsSnap.docs.map((d) => ({
          departmentId: d.id,
          ...d.data(),
        })),
        branches: branchesSnap.docs.map((d) => ({
          branchId: d.id,
          ...d.data(),
        })),
        roles: rolesSnap.docs.map((d) => ({ roleId: d.id, ...d.data() })),
      });
      return;
    }

    res.status(404).json({
      ok: false,
      error: `Route not found: ${method} ${path}. See GET /v1/openapi.json for available endpoints.`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal API error";
    const status =
      message.includes("مطلوب") || message.includes("required") ? 400 : 500;
    res.status(status).json({ ok: false, error: message });
  }
}

/**
 * portalApi — Gen 2 HTTPS OpenAPI 3.1 REST Gateway for external systems, AI tools, and MCP servers.
 */
export const portalApi = onRequest(
  { cors: true, memory: "256MiB", timeoutSeconds: 60 },
  async (req, res) => {
    await handlePortalApiRequest(
      {
        method: req.method,
        path: req.path,
        url: req.url,
        headers: req.headers,
        query: req.query as Record<string, unknown>,
        body: req.body,
      },
      res,
    );
  },
);
