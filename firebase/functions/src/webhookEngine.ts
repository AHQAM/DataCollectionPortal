import * as crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";

export const VALID_WEBHOOK_EVENTS = [
  "workflow.submitted",
  "workflow.approved",
  "workflow.rejected",
  "announcement.published",
  "bi.alert_triggered",
  "system.ping",
] as const;

export type WebhookEventType = (typeof VALID_WEBHOOK_EVENTS)[number];

export interface WebhookSubscriptionDoc {
  webhookId: string;
  name: string;
  url: string;
  events: WebhookEventType[];
  isActive: boolean;
  secretHint: string;
  description?: string;
  createdBy: string;
  createdAt: string;
  lastDeliveryAt?: string | null;
  lastStatusCode?: number | null;
  lastDeliveryOk?: boolean | null;
}

const MAX_WEBHOOK_NAME = 120;
const MAX_WEBHOOK_DESC = 300;
const DELIVERY_TIMEOUT_MS = 8000;

function checkAdmin(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  if (context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية مدير النظام مطلوبة لإدارة الويب هوك. | Admin privileges required to manage webhooks.",
    );
  }
}

function isBlockedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = nums;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

/**
 * Strict SSRF guard for outbound webhook URLs:
 * - HTTPS only
 * - No userinfo credentials
 * - Blocks localhost, .local, .internal, raw IPv4/IPv6 literals, and private ranges
 * - Requires a public FQDN with a dot
 */
export function validateWebhookUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "رابط الويب هوك مطلوب. | Webhook URL is required.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new HttpsError(
      "invalid-argument",
      "صيغة رابط الويب هوك غير صالحة. | Invalid webhook URL format.",
    );
  }

  if (parsed.protocol !== "https:") {
    throw new HttpsError(
      "invalid-argument",
      "يجب أن يستخدم رابط الويب هوك بروتوكول HTTPS الآمن فقط. | Webhook URL must use HTTPS.",
    );
  }

  if (parsed.username || parsed.password) {
    throw new HttpsError(
      "invalid-argument",
      "لا يُسمح ببيانات اعتماد مدمجة في الرابط. | Embedded URL credentials are not allowed.",
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localdomain") ||
    host.includes(":") || // IPv6 literal
    /^[\d.]+$/.test(host) || // Any raw IPv4 literal
    isBlockedIpv4(host) ||
    !host.includes(".")
  ) {
    throw new HttpsError(
      "invalid-argument",
      "الرابط يستهدف عنواناً داخلياً أو غير مسموح به أمنياً. | Webhook target hostname is blocked for SSRF protection.",
    );
  }

  if (parsed.toString().length > 1024) {
    throw new HttpsError(
      "invalid-argument",
      "رابط الويب هوك طويل جداً. | Webhook URL is too long.",
    );
  }

  return parsed.toString();
}

export function signWebhookPayload(
  secret: string,
  timestamp: string,
  body: string,
): string {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `sha256=${digest}`;
}

function sanitizeEvents(raw: unknown): WebhookEventType[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpsError(
      "invalid-argument",
      "يجب اختيار حدث واحد على الأقل. | At least one webhook event is required.",
    );
  }
  const valid = new Set<string>(VALID_WEBHOOK_EVENTS);
  const out = Array.from(
    new Set(
      raw
        .filter((e): e is string => typeof e === "string" && valid.has(e))
        .map((e) => e as WebhookEventType),
    ),
  );
  if (out.length === 0) {
    throw new HttpsError(
      "invalid-argument",
      "لا توجد أحداث صالحة في القائمة. | No valid webhook events provided.",
    );
  }
  return out;
}

async function deliverSingleWebhook(
  sub: WebhookSubscriptionDoc,
  secret: string,
  eventType: WebhookEventType,
  payload: Record<string, unknown>,
): Promise<{
  deliveryId: string;
  success: boolean;
  statusCode: number | null;
  durationMs: number;
  errorMessage: string | null;
}> {
  const deliveryId = `WH-DEL-${uuidv4().substring(0, 10).toUpperCase()}`;
  const timestamp = new Date().toISOString();
  const body = JSON.stringify({
    id: deliveryId,
    event: eventType,
    timestamp,
    data: payload,
  });
  const signature = signWebhookPayload(secret, timestamp, body);
  const startedAt = Date.now();

  let statusCode: number | null = null;
  let success = false;
  let errorMessage: string | null = null;

  try {
    // Re-validate URL at dispatch time (defense in depth)
    const safeUrl = validateWebhookUrl(sub.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);

    try {
      const resp = await fetch(safeUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "CompanyOperationsPortal-Webhooks/4.0",
          "X-Portal-Event": eventType,
          "X-Portal-Delivery": deliveryId,
          "X-Portal-Timestamp": timestamp,
          "X-Portal-Signature": signature,
        },
        body,
        signal: controller.signal,
      });
      statusCode = resp.status;
      success = resp.ok;
      if (!resp.ok) {
        errorMessage = `HTTP ${resp.status} ${resp.statusText || ""}`.trim();
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message.slice(0, 240) : "Delivery failed";
  }

  const durationMs = Date.now() - startedAt;

  try {
    await Promise.all([
      db.collection("webhookDeliveries").doc(deliveryId).set({
        deliveryId,
        webhookId: sub.webhookId,
        webhookName: sub.name,
        eventType,
        targetUrl: sub.url,
        statusCode,
        success,
        durationMs,
        errorMessage,
        createdAt: timestamp,
      }),
      db.collection("webhookSubscriptions").doc(sub.webhookId).update({
        lastDeliveryAt: timestamp,
        lastStatusCode: statusCode,
        lastDeliveryOk: success,
        updatedAt: FieldValue.serverTimestamp(),
      }),
    ]);
  } catch (logErr) {
    console.warn("[webhookEngine] Failed to persist delivery log:", logErr);
  }

  return { deliveryId, success, statusCode, durationMs, errorMessage };
}

/**
 * Fire-and-forget safe internal dispatcher called from workflow, announcement, and BI engines.
 */
export async function dispatchWebhookEventInternal(
  eventType: WebhookEventType,
  payload: Record<string, unknown>,
): Promise<{ dispatched: number; succeeded: number }> {
  try {
    const snap = await db
      .collection("webhookSubscriptions")
      .where("isActive", "==", true)
      .limit(50)
      .get();

    const matching = snap.docs
      .map((d) => ({
        ...(d.data() as WebhookSubscriptionDoc),
        webhookId: d.id,
      }))
      .filter((s) => Array.isArray(s.events) && s.events.includes(eventType));

    if (matching.length === 0) {
      return { dispatched: 0, succeeded: 0 };
    }

    const results = await Promise.allSettled(
      matching.map(async (sub) => {
        const secretSnap = await db
          .collection("webhookSecrets")
          .doc(sub.webhookId)
          .get();
        const secret =
          secretSnap.exists && typeof secretSnap.data()?.secret === "string"
            ? (secretSnap.data()!.secret as string)
            : "";
        return deliverSingleWebhook(sub, secret, eventType, payload);
      }),
    );

    const succeeded = results.filter(
      (r) => r.status === "fulfilled" && r.value.success,
    ).length;

    return { dispatched: matching.length, succeeded };
  } catch (err) {
    console.warn("[webhookEngine] dispatchWebhookEventInternal failed:", err);
    return { dispatched: 0, succeeded: 0 };
  }
}

/**
 * saveWebhookSubscription — Admin callable to create or update an outbound webhook.
 * Returns the raw signing secret ONCE on creation or rotation; stores raw secret in server-only `webhookSecrets`.
 */
export const saveWebhookSubscription = onCallGen2(async (data, context) => {
  checkAdmin(context);

  const { webhookId, name, url, events, isActive, description, rotateSecret } =
    data || {};

  if (typeof name !== "string" || !name.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "اسم الويب هوك مطلوب. | Webhook name is required.",
    );
  }

  const safeUrl = validateWebhookUrl(url);
  const safeEvents = sanitizeEvents(events);
  const cleanName = name.trim().slice(0, MAX_WEBHOOK_NAME);
  const cleanDesc =
    typeof description === "string"
      ? description.trim().slice(0, MAX_WEBHOOK_DESC)
      : "";

  const isUpdate = typeof webhookId === "string" && webhookId.trim().length > 0;
  const docId = isUpdate
    ? webhookId.trim()
    : `WH-${uuidv4().substring(0, 8).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  let revealedSecret: string | null = null;
  let secretHint: string | undefined;

  if (!isUpdate || rotateSecret === true) {
    const rawSecret = `whsec_${crypto.randomBytes(24).toString("hex")}`;
    revealedSecret = rawSecret;
    secretHint = `whsec_••••${rawSecret.slice(-4)}`;
    await db.collection("webhookSecrets").doc(docId).set({
      webhookId: docId,
      secret: rawSecret,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  const ref = db.collection("webhookSubscriptions").doc(docId);
  if (isUpdate) {
    const existing = await ref.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "Webhook subscription not found.");
    }
    await ref.update({
      name: cleanName,
      url: safeUrl,
      events: safeEvents,
      isActive: isActive !== false,
      description: cleanDesc,
      ...(secretHint ? { secretHint } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    await ref.set({
      webhookId: docId,
      name: cleanName,
      url: safeUrl,
      events: safeEvents,
      isActive: isActive !== false,
      secretHint: secretHint || "whsec_••••",
      description: cleanDesc,
      createdBy: context.auth!.uid,
      createdAt: nowIso,
      lastDeliveryAt: null,
      lastStatusCode: null,
      lastDeliveryOk: null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: USER_ROLES.ADMIN,
    action: isUpdate ? "WEBHOOK_UPDATED" : "WEBHOOK_CREATED",
    entityType: "SYSTEM",
    entityId: docId,
    details: { name: cleanName, events: safeEvents, rotated: !!revealedSecret },
  });

  return {
    success: true,
    webhookId: docId,
    ...(revealedSecret ? { signingSecret: revealedSecret } : {}),
  };
});

/**
 * deleteWebhookSubscription — removes webhook metadata and its server-only signing secret.
 */
export const deleteWebhookSubscription = onCallGen2(async (data, context) => {
  checkAdmin(context);

  const { webhookId } = data || {};
  if (typeof webhookId !== "string" || !webhookId.trim()) {
    throw new HttpsError("invalid-argument", "webhookId is required.");
  }

  const docId = webhookId.trim();
  await Promise.all([
    db.collection("webhookSubscriptions").doc(docId).delete(),
    db.collection("webhookSecrets").doc(docId).delete(),
  ]);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: USER_ROLES.ADMIN,
    action: "WEBHOOK_DELETED",
    entityType: "SYSTEM",
    entityId: docId,
  });

  return { success: true, webhookId: docId };
});

/**
 * testWebhookSubscription — sends a signed `system.ping` event to verify connectivity.
 */
export const testWebhookSubscription = onCallGen2(async (data, context) => {
  checkAdmin(context);

  const { webhookId } = data || {};
  if (typeof webhookId !== "string" || !webhookId.trim()) {
    throw new HttpsError("invalid-argument", "webhookId is required.");
  }

  const docId = webhookId.trim();
  const [subSnap, secretSnap] = await Promise.all([
    db.collection("webhookSubscriptions").doc(docId).get(),
    db.collection("webhookSecrets").doc(docId).get(),
  ]);

  if (!subSnap.exists) {
    throw new HttpsError("not-found", "Webhook subscription not found.");
  }

  const sub = {
    ...(subSnap.data() as WebhookSubscriptionDoc),
    webhookId: docId,
  };
  const secret =
    secretSnap.exists && typeof secretSnap.data()?.secret === "string"
      ? (secretSnap.data()!.secret as string)
      : "";

  const result = await deliverSingleWebhook(sub, secret, "system.ping", {
    message: "Test ping from Company Operations & BI Portal",
    triggeredBy: context.auth!.uid,
    portalVersion: "4.0",
  });

  return result;
});
