import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";
import { WebhookEventType, ApiKeyScope, AiAssistantResponse } from "../types";

export const integrationsApi = {
  saveWebhookSubscription: async (payload: {
    webhookId?: string;
    name: string;
    url: string;
    events: WebhookEventType[];
    isActive?: boolean;
    description?: string;
    rotateSecret?: boolean;
  }) => {
    const fn = httpsCallable(functions, "saveWebhookSubscription");
    const res = await fn(payload);
    return res.data as {
      success: boolean;
      webhookId: string;
      signingSecret?: string;
    };
  },

  deleteWebhookSubscription: async (webhookId: string) => {
    const fn = httpsCallable(functions, "deleteWebhookSubscription");
    const res = await fn({ webhookId });
    return res.data as { success: boolean; webhookId: string };
  },

  testWebhookSubscription: async (webhookId: string) => {
    const fn = httpsCallable(functions, "testWebhookSubscription");
    const res = await fn({ webhookId });
    return res.data as {
      deliveryId: string;
      success: boolean;
      statusCode: number | null;
      durationMs: number;
      errorMessage: string | null;
    };
  },

  createApiKey: async (payload: {
    name: string;
    scopes: ApiKeyScope[];
    expiresInDays?: number | null;
  }) => {
    const fn = httpsCallable(functions, "createApiKey");
    const res = await fn(payload);
    return res.data as {
      success: boolean;
      keyId: string;
      keyPrefix: string;
      scopes: ApiKeyScope[];
      expiresAt: string | null;
      rawKey: string;
    };
  },

  revokeApiKey: async (keyId: string) => {
    const fn = httpsCallable(functions, "revokeApiKey");
    const res = await fn({ keyId });
    return res.data as { success: boolean; keyId: string };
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
  }) => {
    const fn = httpsCallable(functions, "askPortalAssistant");
    const res = await fn(payload);
    return res.data as AiAssistantResponse;
  },

  deployDepartmentStarterPack: async (payload: {
    packIds: Array<
      "HR_PACK" | "MERCHANDISING_PACK" | "SALES_PACK" | "IT_ADMIN_PACK"
    >;
    publishProcedures?: boolean;
    includeAnnouncements?: boolean;
    includeBiAlerts?: boolean;
  }) => {
    const fn = httpsCallable(functions, "deployDepartmentStarterPack");
    const res = await fn(payload);
    return res.data as {
      success: boolean;
      deployedPacks: string[];
      created: {
        departments: number;
        roles: number;
        procedures: number;
        biAlerts: number;
        announcements: number;
      };
      skipped: {
        departments: number;
        roles: number;
        procedures: number;
        biAlerts: number;
        announcements: number;
      };
    };
  },
};
