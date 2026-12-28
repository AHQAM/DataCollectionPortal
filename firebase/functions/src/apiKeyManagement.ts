import * as crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";

export const VALID_API_KEY_SCOPES = [
  "read:bi",
  "read:merchandising",
  "read:workflows",
  "write:workflows",
  "read:announcements",
  "read:org",
] as const;

export type ApiKeyScope = (typeof VALID_API_KEY_SCOPES)[number];

export interface ApiKeyDoc {
  keyId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: ApiKeyScope[];
  isActive: boolean;
  expiresAt?: string | null;
  createdBy: string;
  createdAt: string;
  lastUsedAt?: string | null;
  revokedAt?: string | null;
  revokedBy?: string | null;
}

function checkAdmin(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  if (context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية مدير النظام مطلوبة لإدارة مفاتيح API. | Admin privileges required to manage API keys.",
    );
  }
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

function sanitizeScopes(raw: unknown): ApiKeyScope[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpsError(
      "invalid-argument",
      "يجب تحديد صلاحية واحدة على الأقل للمفتاح. | At least one API key scope is required.",
    );
  }
  const allowed = new Set<string>(VALID_API_KEY_SCOPES);
  const scopes = Array.from(
    new Set(
      raw
        .filter((s): s is string => typeof s === "string" && allowed.has(s))
        .map((s) => s as ApiKeyScope),
    ),
  );
  if (scopes.length === 0) {
    throw new HttpsError("invalid-argument", "No valid API key scopes given.");
  }
  return scopes;
}

/**
 * createApiKey — Admin callable that issues a scoped Bearer API key.
 * Only the SHA-256 hash is persisted; the raw key is returned ONCE.
 */
export const createApiKey = onCallGen2(async (data, context) => {
  checkAdmin(context);

  const { name, scopes, expiresInDays } = data || {};
  if (typeof name !== "string" || !name.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "اسم مفتاح API مطلوب. | API key name is required.",
    );
  }

  const cleanName = name.trim().slice(0, 120);
  const cleanScopes = sanitizeScopes(scopes);

  let expiresAt: string | null = null;
  if (
    typeof expiresInDays === "number" &&
    Number.isFinite(expiresInDays) &&
    expiresInDays > 0
  ) {
    const clampedDays = Math.min(Math.round(expiresInDays), 730);
    expiresAt = new Date(
      Date.now() + clampedDays * 24 * 3600 * 1000,
    ).toISOString();
  }

  const keyId = `KEY-${uuidv4().substring(0, 10).toUpperCase()}`;
  const rawKey = `dcp_live_${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  const nowIso = new Date().toISOString();

  await db.collection("apiKeys").doc(keyId).set({
    keyId,
    name: cleanName,
    keyPrefix,
    keyHash,
    scopes: cleanScopes,
    isActive: true,
    expiresAt,
    createdBy: context.auth!.uid,
    createdAt: nowIso,
    lastUsedAt: null,
    revokedAt: null,
    revokedBy: null,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: USER_ROLES.ADMIN,
    action: "API_KEY_CREATED",
    entityType: "SYSTEM",
    entityId: keyId,
    details: { name: cleanName, scopes: cleanScopes, keyPrefix, expiresAt },
  });

  return {
    success: true,
    keyId,
    keyPrefix,
    scopes: cleanScopes,
    expiresAt,
    rawKey,
  };
});

/**
 * revokeApiKey — permanently disables an API key.
 */
export const revokeApiKey = onCallGen2(async (data, context) => {
  checkAdmin(context);

  const { keyId } = data || {};
  if (typeof keyId !== "string" || !keyId.trim()) {
    throw new HttpsError("invalid-argument", "keyId is required.");
  }

  const ref = db.collection("apiKeys").doc(keyId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "API key not found.");
  }

  const nowIso = new Date().toISOString();
  await ref.update({
    isActive: false,
    revokedAt: nowIso,
    revokedBy: context.auth!.uid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: USER_ROLES.ADMIN,
    action: "API_KEY_REVOKED",
    entityType: "SYSTEM",
    entityId: keyId.trim(),
  });

  return { success: true, keyId: keyId.trim() };
});

export interface ApiKeyAuthResult {
  ok: boolean;
  status?: number;
  error?: string;
  keyDoc?: ApiKeyDoc;
}

/**
 * Authenticates an incoming REST/MCP request using `Authorization: Bearer dcp_live_...`
 * or `x-api-key: dcp_live_...` and checks required scope.
 */
export async function authenticateApiKey(
  headers: Record<string, string | string[] | undefined>,
  requiredScope: ApiKeyScope,
): Promise<ApiKeyAuthResult> {
  const authHeader = headers["authorization"] || headers["Authorization"];
  const xApiKey = headers["x-api-key"] || headers["X-Api-Key"];

  let rawToken = "";
  const authVal = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  const keyVal = Array.isArray(xApiKey) ? xApiKey[0] : xApiKey;

  if (typeof authVal === "string" && authVal.startsWith("Bearer ")) {
    rawToken = authVal.slice(7).trim();
  } else if (typeof keyVal === "string" && keyVal.trim()) {
    rawToken = keyVal.trim();
  }

  if (!rawToken || !rawToken.startsWith("dcp_live_")) {
    return {
      ok: false,
      status: 401,
      error: "Missing or invalid Bearer API key (expected dcp_live_...).",
    };
  }

  const digest = hashApiKey(rawToken);
  const snap = await db
    .collection("apiKeys")
    .where("keyHash", "==", digest)
    .limit(1)
    .get();

  if (snap.empty) {
    return { ok: false, status: 401, error: "Invalid API key." };
  }

  const docSnap = snap.docs[0];
  const keyDoc = { ...(docSnap.data() as ApiKeyDoc), keyId: docSnap.id };

  if (!keyDoc.isActive) {
    return { ok: false, status: 401, error: "API key has been revoked." };
  }

  if (keyDoc.expiresAt) {
    const expMs = Date.parse(keyDoc.expiresAt);
    if (!Number.isNaN(expMs) && expMs < Date.now()) {
      return { ok: false, status: 401, error: "API key has expired." };
    }
  }

  if (!Array.isArray(keyDoc.scopes) || !keyDoc.scopes.includes(requiredScope)) {
    return {
      ok: false,
      status: 403,
      error: `Insufficient API key scope. Required: ${requiredScope}`,
    };
  }

  // Non-blocking lastUsedAt heartbeat
  void docSnap.ref
    .update({ lastUsedAt: new Date().toISOString() })
    .catch(() => {});

  return { ok: true, keyDoc };
}
