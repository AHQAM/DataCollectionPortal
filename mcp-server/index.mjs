#!/usr/bin/env node
/**
 * Company Operations & BI Portal — Standalone MCP Server (stdio JSON-RPC 2.0)
 *
 * Connects any MCP-compatible AI tool (Antigravity, Claude Desktop, Cursor,
 * Gemini CLI, Windsurf, OpenAI Agents) to the live Portal OpenAPI 3.1 Gateway.
 *
 * Required environment variables:
 *   PORTAL_API_URL — e.g. https://us-central1-landsurvey-ebb3b.cloudfunctions.net/portalApi
 *   PORTAL_API_KEY — Scoped Bearer key created in Portal -> AI & Integrations (dcp_live_...)
 */

import readline from "node:readline";

const PORTAL_API_URL = (
  process.env.PORTAL_API_URL ||
  "https://us-central1-landsurvey-ebb3b.cloudfunctions.net/portalApi"
).replace(/\/+$/, "");

const PORTAL_API_KEY = (process.env.PORTAL_API_KEY || "").trim();

export const MCP_TOOLS = [
  {
    name: "get_company_kpis",
    description:
      "Retrieve live company-wide executive KPIs: campaign completion %, pending & overdue SLA workflows, active users, branches, and departments. Requires API key scope: read:bi.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_merchandising_scorecard",
    description:
      "Retrieve the Merchandising Store Compliance Scorecard (store completion, GPS verification, shelf photo evidence, and compliance score). Requires API key scope: read:merchandising.",
    inputSchema: {
      type: "object",
      properties: {
        branchId: { type: "string", description: "Optional branch ID filter" },
        requestId: {
          type: "string",
          description: "Optional campaign/request ID filter",
        },
        limit: {
          type: "integer",
          description: "Maximum store rows to return (default 100, max 500)",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_workflows",
    description:
      "List internal procedure & approval workflow instances with optional status or department filters. Requires API key scope: read:workflows.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: [
            "PendingApproval",
            "Approved",
            "Rejected",
            "ReturnedForEdit",
            "Cancelled",
          ],
          description: "Optional workflow status filter",
        },
        departmentId: {
          type: "string",
          description: "Optional department ID filter",
        },
        limit: {
          type: "integer",
          description: "Max workflows to return (default 50)",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "submit_workflow",
    description:
      "Submit a new internal procedure workflow instance on behalf of a user or automation. Requires API key scope: write:workflows.",
    inputSchema: {
      type: "object",
      required: ["procedureId", "formData"],
      properties: {
        procedureId: {
          type: "string",
          description: "Published procedure ID from list_procedures",
        },
        requesterId: {
          type: "string",
          description: "Optional portal userId to submit on behalf of",
        },
        comment: {
          type: "string",
          description: "Optional submission notes",
        },
        formData: {
          type: "object",
          description: "Key-value map matching the procedure's form fields",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_procedures",
    description:
      "List all published internal company procedures and their form field schemas. Requires API key scope: read:workflows.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "list_announcements",
    description:
      "List published company announcements, policy circulars, and planogram notices. Requires API key scope: read:announcements.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["HR", "SALES", "MERCHANDISING", "IT", "OPERATIONS", "GENERAL"],
          description: "Optional announcement category filter",
        },
        limit: {
          type: "integer",
          description: "Max announcements to return (default 50)",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_org_structure",
    description:
      "Retrieve company departments, branches, and custom roles hierarchy. Requires API key scope: read:org.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
];

async function callPortalApi(path, options = {}) {
  if (!PORTAL_API_KEY) {
    return {
      ok: false,
      error:
        "PORTAL_API_KEY environment variable is not set. Create a scoped API key in Portal -> AI & Integrations.",
    };
  }

  const url = `${PORTAL_API_URL}${path}`;
  const resp = await fetch(url, {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${PORTAL_API_KEY}`,
      "Content-Type": "application/json",
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await resp.text();
  try {
    const json = JSON.parse(text);
    return { ok: resp.ok, status: resp.status, data: json };
  } catch {
    return { ok: resp.ok, status: resp.status, data: { raw: text } };
  }
}

export async function executeTool(name, args = {}) {
  const qs = (params) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        sp.set(k, String(v));
      }
    }
    const str = sp.toString();
    return str ? `?${str}` : "";
  };

  switch (name) {
    case "get_company_kpis":
      return callPortalApi("/v1/kpi-summary");
    case "get_merchandising_scorecard":
      return callPortalApi(
        `/v1/merchandising/scorecard${qs({
          branchId: args.branchId,
          requestId: args.requestId,
          limit: args.limit,
        })}`,
      );
    case "list_workflows":
      return callPortalApi(
        `/v1/workflows${qs({
          status: args.status,
          departmentId: args.departmentId,
          limit: args.limit,
        })}`,
      );
    case "submit_workflow":
      return callPortalApi("/v1/workflows", {
        method: "POST",
        body: {
          procedureId: args.procedureId,
          requesterId: args.requesterId,
          comment: args.comment,
          formData: args.formData || {},
        },
      });
    case "list_procedures":
      return callPortalApi("/v1/procedures");
    case "list_announcements":
      return callPortalApi(
        `/v1/announcements${qs({
          category: args.category,
          limit: args.limit,
        })}`,
      );
    case "get_org_structure":
      return callPortalApi("/v1/departments");
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

function writeMessage(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

export async function handleJsonRpc(req) {
  if (!req || typeof req !== "object") return;
  const { id, method, params } = req;

  // Notifications have no id and expect no response
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === "initialize") {
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: {
            name: "company-operations-portal-mcp",
            version: "4.0.0",
          },
        },
      });
      return;
    }

    if (method === "ping") {
      writeMessage({ jsonrpc: "2.0", id, result: {} });
      return;
    }

    if (method === "tools/list") {
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: { tools: MCP_TOOLS },
      });
      return;
    }

    if (method === "tools/call") {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const result = await executeTool(toolName, toolArgs);
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(result.data ?? result, null, 2),
            },
          ],
          isError: !result.ok,
        },
      });
      return;
    }

    writeMessage({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    writeMessage({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : "Internal MCP error",
      },
    });
  }
}

// Start stdio listener when executed directly
if (
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))
) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed);
      void handleJsonRpc(parsed);
    } catch {
      // Ignore malformed non-JSON lines
    }
  });
}
