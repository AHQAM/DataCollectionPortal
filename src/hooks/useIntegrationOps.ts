import { integrationsApi } from "../services";
import { WebhookEventType, ApiKeyScope, AiAssistantResponse } from "../types";
import { logAudit } from "../utils/audit";

function extractError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; details?: { message?: string } };
    if (e.details?.message) return e.details.message;
    if (e.message) return e.message;
  }
  return fallback;
}

export const useIntegrationOps = () => {
  return {
    saveWebhookSubscription: async (payload: {
      webhookId?: string;
      name: string;
      url: string;
      events: WebhookEventType[];
      isActive?: boolean;
      description?: string;
      rotateSecret?: boolean;
    }): Promise<{
      success: boolean;
      webhookId?: string;
      signingSecret?: string;
      message?: string;
    }> => {
      try {
        const res = await integrationsApi.saveWebhookSubscription(payload);
        logAudit(
          payload.webhookId ? "WEBHOOK_UPDATED" : "WEBHOOK_CREATED",
          "SYSTEM",
          res.webhookId,
          { name: payload.name, events: payload.events },
        );
        return {
          success: true,
          webhookId: res.webhookId,
          signingSecret: res.signingSecret,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to save webhook subscription."),
        };
      }
    },

    deleteWebhookSubscription: async (
      webhookId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await integrationsApi.deleteWebhookSubscription(webhookId);
        logAudit("WEBHOOK_DELETED", "SYSTEM", webhookId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to delete webhook subscription."),
        };
      }
    },

    testWebhookSubscription: async (
      webhookId: string,
    ): Promise<{
      success: boolean;
      statusCode?: number | null;
      durationMs?: number;
      errorMessage?: string | null;
      message?: string;
    }> => {
      try {
        const res = await integrationsApi.testWebhookSubscription(webhookId);
        return {
          success: res.success,
          statusCode: res.statusCode,
          durationMs: res.durationMs,
          errorMessage: res.errorMessage,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to send test webhook ping."),
        };
      }
    },

    createApiKey: async (payload: {
      name: string;
      scopes: ApiKeyScope[];
      expiresInDays?: number | null;
    }): Promise<{
      success: boolean;
      keyId?: string;
      keyPrefix?: string;
      rawKey?: string;
      message?: string;
    }> => {
      try {
        const res = await integrationsApi.createApiKey(payload);
        logAudit("API_KEY_CREATED", "SYSTEM", res.keyId, {
          name: payload.name,
          scopes: payload.scopes,
        });
        return {
          success: true,
          keyId: res.keyId,
          keyPrefix: res.keyPrefix,
          rawKey: res.rawKey,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to create API key."),
        };
      }
    },

    revokeApiKey: async (
      keyId: string,
    ): Promise<{ success: boolean; message?: string }> => {
      try {
        await integrationsApi.revokeApiKey(keyId);
        logAudit("API_KEY_REVOKED", "SYSTEM", keyId, {});
        return { success: true };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to revoke API key."),
        };
      }
    },

    askPortalAssistant: async (payload: {
      prompt: string;
      lang: "ar" | "en";
      mode?:
        | "general"
        | "brief"
        | "merchandising"
        | "draft_announcement"
        | "draft_procedure";
    }): Promise<{
      success: boolean;
      data?: AiAssistantResponse;
      message?: string;
    }> => {
      try {
        const data = await integrationsApi.askPortalAssistant(payload);
        return { success: true, data };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "AI assistant request failed."),
        };
      }
    },

    deployDepartmentStarterPack: async (payload: {
      packIds: Array<
        "HR_PACK" | "MERCHANDISING_PACK" | "SALES_PACK" | "IT_ADMIN_PACK"
      >;
      publishProcedures?: boolean;
      includeAnnouncements?: boolean;
      includeBiAlerts?: boolean;
    }): Promise<{
      success: boolean;
      created?: {
        departments: number;
        roles: number;
        procedures: number;
        biAlerts: number;
        announcements: number;
      };
      skipped?: {
        departments: number;
        roles: number;
        procedures: number;
        biAlerts: number;
        announcements: number;
      };
      message?: string;
    }> => {
      try {
        const res = await integrationsApi.deployDepartmentStarterPack(payload);
        logAudit(
          "STARTER_PACKS_DEPLOYED",
          "SYSTEM",
          payload.packIds.join(","),
          {
            created: res.created,
            skipped: res.skipped,
          },
        );
        return {
          success: true,
          created: res.created,
          skipped: res.skipped,
        };
      } catch (err) {
        return {
          success: false,
          message: extractError(err, "Failed to deploy starter packs."),
        };
      }
    },
  };
};
