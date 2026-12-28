import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminIntegrations } from "../components/admin/AdminIntegrations";
import { useApp } from "../context/AppContext";

vi.mock("../context/AppContext", () => ({
  useApp: vi.fn(),
}));

describe("Phase 5C — AI & Integrations Hub UI (AdminIntegrations)", () => {
  const createApiKeyMock = vi.fn();
  const revokeApiKeyMock = vi.fn();
  const saveWebhookMock = vi.fn();
  const deleteWebhookMock = vi.fn();
  const testWebhookMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useApp).mockReturnValue({
      lang: "en",
      webhookSubscriptions: [
        {
          webhookId: "WH-1",
          name: "n8n Approvals",
          url: "https://hooks.n8n.example.com/portal",
          events: ["workflow.submitted"],
          isActive: true,
          secretHint: "whsec_••••9999",
          createdBy: "admin1",
          createdAt: "2026-12-28T00:00:00Z",
          lastStatusCode: 200,
          lastDeliveryOk: true,
        },
      ],
      webhookDeliveries: [
        {
          deliveryId: "DEL-1",
          webhookId: "WH-1",
          webhookName: "n8n Approvals",
          eventType: "workflow.submitted",
          targetUrl: "https://hooks.n8n.example.com/portal",
          statusCode: 200,
          success: true,
          durationMs: 145,
          errorMessage: null,
          createdAt: "2026-12-28T00:05:00Z",
        },
      ],
      apiKeys: [
        {
          keyId: "KEY-1",
          name: "Antigravity MCP",
          keyPrefix: "dcp_live_123456",
          scopes: ["read:bi", "read:merchandising"],
          isActive: true,
          createdBy: "admin1",
          createdAt: "2026-12-28T00:00:00Z",
        },
      ],
      createApiKey: createApiKeyMock,
      revokeApiKey: revokeApiKeyMock,
      saveWebhookSubscription: saveWebhookMock,
      deleteWebhookSubscription: deleteWebhookMock,
      testWebhookSubscription: testWebhookMock,
    } as unknown as ReturnType<typeof useApp>);
  });

  it("renders MCP & OpenAPI snippets and lets admins issue API keys and ping webhooks", async () => {
    createApiKeyMock.mockResolvedValue({
      success: true,
      keyId: "KEY-NEW",
      keyPrefix: "dcp_live_abcdef",
      rawKey: "dcp_live_abcdef1234567890",
    });
    testWebhookMock.mockResolvedValue({
      success: true,
      statusCode: 200,
      durationMs: 92,
      errorMessage: null,
    });

    render(<AdminIntegrations />);

    // Default tab shows MCP & OpenAPI connectors
    expect(screen.getByText(/MCP Server/i)).toBeTruthy();
    expect(screen.getByText(/OpenAPI 3.1 Specification/i)).toBeTruthy();

    // Switch to Scoped API Keys tab & create a key
    fireEvent.click(screen.getByText("Scoped API Keys"));
    fireEvent.change(screen.getByLabelText(/Client \/ AI Tool Name/i), {
      target: { value: "Power BI Live" },
    });
    fireEvent.click(screen.getByText("Generate API Key"));

    await waitFor(() => {
      expect(createApiKeyMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText("dcp_live_abcdef1234567890")).toBeTruthy();
    });

    // Switch to Outbound Webhooks tab & send Test Ping
    fireEvent.click(screen.getByText("Outbound Webhooks"));
    expect(screen.getAllByText("n8n Approvals").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Test Ping"));

    await waitFor(() => {
      expect(testWebhookMock).toHaveBeenCalledWith("WH-1");
    });
  });
});
