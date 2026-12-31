import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import {
  sanitizeCustomRoleIds,
  sanitizeRolePermissions,
} from "./config/orgClaims";

export type ChatChannelType = "GENERAL" | "CHANNEL" | "DM";

export const GENERAL_CHANNEL_ID = "general";

const MAX_CHANNEL_NAME = 80;
const MAX_CHANNEL_DESC = 300;
const MAX_MESSAGE_LEN = 3000;

export function buildDmChannelId(uidA: string, uidB: string): string {
  const sorted = [uidA.trim(), uidB.trim()].sort();
  return `dm_${sorted[0]}__${sorted[1]}`;
}

export async function ensureGeneralChannelDoc(): Promise<void> {
  const ref = db.collection("chatChannels").doc(GENERAL_CHANNEL_ID);
  const snap = await ref.get();
  if (!snap.exists) {
    const nowIso = new Date().toISOString();
    await ref.set({
      channelId: GENERAL_CHANNEL_ID,
      type: "GENERAL",
      nameAr: "القناة العامة للشركة",
      nameEn: "General Company Channel",
      description:
        "مساحة التواصل الرسمية لجميع موظفي الشركة | Official company-wide channel",
      memberIds: [],
      adminIds: [],
      isArchived: false,
      lastMessageText: "",
      lastMessageAt: nowIso,
      lastMessageSenderId: null,
      lastMessageSenderName: null,
      createdBy: "SYSTEM",
      createdAt: nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
}

async function userCanCreateChannels(
  context: CallableContextCompat,
): Promise<boolean> {
  if (!context.auth) return false;
  const token = context.auth.token || {};
  if (token.role === USER_ROLES.ADMIN || token.canCreateChannels === true) {
    return true;
  }

  // Live fallback check against user's assigned custom roles so newly granted permissions work immediately
  const userDoc = await db.collection("users").doc(context.auth.uid).get();
  if (!userDoc.exists) return false;
  const roleIds = sanitizeCustomRoleIds(userDoc.data()?.customRoleIds);
  if (roleIds.length === 0) return false;

  const roleSnaps = await Promise.all(
    roleIds.map((rId) => db.collection("roles").doc(rId).get()),
  );
  return roleSnaps.some((s) => {
    if (!s.exists) return false;
    const rd = s.data();
    if (!rd || rd.isActive === false) return false;
    return sanitizeRolePermissions(rd.permissions).canCreateChannels === true;
  });
}

function sanitizeAttachmentUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
    throw new HttpsError(
      "invalid-argument",
      "رابط المرفق غير صالح. | Invalid attachment URL.",
    );
  }
  return trimmed.slice(0, 2048);
}

/**
 * listChatDirectory — ensures `#General` exists and returns safe public colleague directory
 * for starting 1-on-1 DMs or adding channel members (never exposes sensitive user fields).
 */
export const listChatDirectory = onCallGen2(async (_data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  await ensureGeneralChannelDoc();

  const usersSnap = await db.collection("users").limit(1000).get();
  const directory = usersSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
    .filter((u) => u.isActive !== false)
    .map((u) => ({
      userId: String(u.userId || u.id),
      userNameAr: String(u.userNameAr || u.username || u.id),
      userNameEn: String(u.userNameEn || u.userNameAr || u.username || u.id),
      role: String(u.role || "REP"),
      departmentId: typeof u.departmentId === "string" ? u.departmentId : null,
      branchId: typeof u.branchId === "string" ? u.branchId : null,
      jobTitleAr: typeof u.jobTitleAr === "string" ? u.jobTitleAr : null,
      jobTitleEn: typeof u.jobTitleEn === "string" ? u.jobTitleEn : null,
    }))
    .sort((a, b) => a.userNameAr.localeCompare(b.userNameAr));

  const canCreate = await userCanCreateChannels(context);

  return {
    ok: true,
    generalChannelId: GENERAL_CHANNEL_ID,
    canCreateChannels: canCreate,
    directory,
  };
});

/**
 * startDirectChat — idempotently opens or creates a private 1-on-1 DM channel with another colleague.
 */
export const startDirectChat = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const uid = context.auth.uid;
  const targetUserId =
    typeof data?.targetUserId === "string" ? data.targetUserId.trim() : "";

  if (!targetUserId || targetUserId === uid) {
    throw new HttpsError(
      "invalid-argument",
      "يرجى اختيار زميل مختلف لبدء المحادثة. | Please select another colleague.",
    );
  }

  const [meSnap, targetSnap] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("users").doc(targetUserId).get(),
  ]);

  if (!targetSnap.exists || targetSnap.data()?.isActive === false) {
    throw new HttpsError(
      "not-found",
      "الموظف غير موجود أو حسابه غير نشط. | Colleague not found or inactive.",
    );
  }

  const channelId = buildDmChannelId(uid, targetUserId);
  const channelRef = db.collection("chatChannels").doc(channelId);
  const existing = await channelRef.get();

  const meData = meSnap.exists ? meSnap.data()! : {};
  const targetData = targetSnap.data()!;
  const meNameAr = String(meData.userNameAr || meData.username || uid);
  const meNameEn = String(meData.userNameEn || meNameAr);
  const targetNameAr = String(
    targetData.userNameAr || targetData.username || targetUserId,
  );
  const targetNameEn = String(targetData.userNameEn || targetNameAr);

  if (!existing.exists) {
    const nowIso = new Date().toISOString();
    await channelRef.set({
      channelId,
      type: "DM",
      nameAr: `${meNameAr} ↔ ${targetNameAr}`,
      nameEn: `${meNameEn} ↔ ${targetNameEn}`,
      description: "",
      memberIds: [uid, targetUserId],
      memberNames: {
        [uid]: { ar: meNameAr, en: meNameEn },
        [targetUserId]: { ar: targetNameAr, en: targetNameEn },
      },
      adminIds: [uid, targetUserId],
      isArchived: false,
      lastMessageText: "",
      lastMessageAt: nowIso,
      lastMessageSenderId: null,
      lastMessageSenderName: null,
      createdBy: uid,
      createdAt: nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  return { ok: true, channelId };
});

/**
 * createChatChannel — creates a custom team/department/project channel.
 * Allowed ONLY for Admins or roles granted `canCreateChannels` by Admin.
 */
export const createChatChannel = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const allowed = await userCanCreateChannels(context);
  if (!allowed) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إنشاء القنوات مطلوبة من مدير النظام. | Channel creation permission required from Admin.",
    );
  }

  const nameAr =
    typeof data?.nameAr === "string"
      ? data.nameAr.trim().slice(0, MAX_CHANNEL_NAME)
      : "";
  const nameEn =
    typeof data?.nameEn === "string" && data.nameEn.trim()
      ? data.nameEn.trim().slice(0, MAX_CHANNEL_NAME)
      : nameAr;
  const description =
    typeof data?.description === "string"
      ? data.description.trim().slice(0, MAX_CHANNEL_DESC)
      : "";

  if (!nameAr) {
    throw new HttpsError(
      "invalid-argument",
      "اسم القناة مطلوب. | Channel name is required.",
    );
  }

  const uid = context.auth.uid;
  const rawMembers: unknown[] = Array.isArray(data?.memberIds)
    ? data.memberIds
    : [];
  const memberIds = Array.from(
    new Set<string>([
      uid,
      ...rawMembers
        .filter(
          (m): m is string => typeof m === "string" && m.trim().length > 0,
        )
        .map((m) => m.trim()),
    ]),
  ).slice(0, 200);

  const channelId = `ch_${uuidv4().substring(0, 10).toLowerCase()}`;
  const nowIso = new Date().toISOString();

  await db
    .collection("chatChannels")
    .doc(channelId)
    .set({
      channelId,
      type: "CHANNEL",
      nameAr,
      nameEn,
      description,
      memberIds,
      adminIds: [uid],
      isArchived: false,
      lastMessageText: "",
      lastMessageAt: nowIso,
      lastMessageSenderId: null,
      lastMessageSenderName: null,
      createdBy: uid,
      createdAt: nowIso,
      updatedAt: FieldValue.serverTimestamp(),
    });

  // Notify added members (except creator)
  const others = memberIds.filter((id) => id !== uid).slice(0, 50);
  await Promise.allSettled([
    ...others.map((memberUid) =>
      sendNotificationInternal(
        memberUid,
        `تمت إضافتك إلى قناة: ${nameAr}`,
        `Added to channel: ${nameEn}`,
        "افتح المراسلات الداخلية لبدء التفاعل مع الفريق.",
        "Open Internal Chat to collaborate with your team.",
        { type: "INTERNAL_CHAT", channelId },
      ),
    ),
    logAuditSafe({
      userId: uid,
      userRole: context.auth.token.role || "USER",
      action: "CHAT_CHANNEL_CREATED",
      entityType: "SYSTEM",
      entityId: channelId,
      details: { nameAr, memberCount: memberIds.length },
    }),
  ]);

  return { ok: true, channelId };
});

/**
 * updateChatChannelMembers — Admin or channel creator/admin adds/removes members or archives a channel.
 */
export const updateChatChannelMembers = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const channelId =
    typeof data?.channelId === "string" ? data.channelId.trim() : "";
  if (!channelId || channelId === GENERAL_CHANNEL_ID) {
    throw new HttpsError(
      "invalid-argument",
      "لا يمكن تعديل عضوية القناة العامة. | Cannot modify General channel membership.",
    );
  }

  const ref = db.collection("chatChannels").doc(channelId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Channel not found.");
  }

  const ch = snap.data()!;
  if (ch.type !== "CHANNEL") {
    throw new HttpsError(
      "failed-precondition",
      "يمكن تعديل الأعضاء للقنوات الجماعية فقط. | Only group channels support member management.",
    );
  }

  const uid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
  const channelAdmins: string[] = Array.isArray(ch.adminIds) ? ch.adminIds : [];
  if (!isAdmin && !channelAdmins.includes(uid) && ch.createdBy !== uid) {
    throw new HttpsError(
      "permission-denied",
      "فقط مدير النظام أو منشئ القناة يمكنه تعديل الأعضاء. | Only Admin or channel creator can manage members.",
    );
  }

  const currentMembers = new Set<string>(
    Array.isArray(ch.memberIds) ? ch.memberIds : [],
  );
  const addIds: string[] = Array.isArray(data?.addUserIds)
    ? data.addUserIds.filter((x: unknown): x is string => typeof x === "string")
    : [];
  const removeIds: string[] = Array.isArray(data?.removeUserIds)
    ? data.removeUserIds.filter(
        (x: unknown): x is string => typeof x === "string",
      )
    : [];

  for (const id of addIds) {
    if (id.trim()) currentMembers.add(id.trim());
  }
  for (const id of removeIds) {
    if (id.trim() !== ch.createdBy) currentMembers.delete(id.trim());
  }

  const nextMembers = Array.from(currentMembers).slice(0, 200);
  const patch: Record<string, unknown> = {
    memberIds: nextMembers,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (typeof data?.archive === "boolean") {
    patch.isArchived = data.archive;
  }

  await ref.update(patch);

  await logAuditSafe({
    userId: uid,
    userRole: context.auth.token.role || "USER",
    action: "CHAT_CHANNEL_UPDATED",
    entityType: "SYSTEM",
    entityId: channelId,
    details: { added: addIds.length, removed: removeIds.length },
  });

  return { ok: true, channelId, memberIds: nextMembers };
});

/**
 * sendChatMessage — verifies membership, writes message + channel metadata, and pushes FCM alerts.
 */
export const sendChatMessage = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const uid = context.auth.uid;
  const isAdmin = context.auth.token.role === USER_ROLES.ADMIN;
  const channelId =
    typeof data?.channelId === "string" ? data.channelId.trim() : "";

  if (!channelId) {
    throw new HttpsError("invalid-argument", "channelId is required.");
  }

  if (channelId === GENERAL_CHANNEL_ID) {
    await ensureGeneralChannelDoc();
  }

  const channelRef = db.collection("chatChannels").doc(channelId);
  const channelSnap = await channelRef.get();
  if (!channelSnap.exists) {
    throw new HttpsError("not-found", "Channel not found.");
  }

  const channel = channelSnap.data()!;
  if (channel.isArchived === true) {
    throw new HttpsError(
      "failed-precondition",
      "هذه القناة مؤرشفة ولا تقبل رسائل جديدة. | This channel is archived.",
    );
  }

  const members: string[] = Array.isArray(channel.memberIds)
    ? channel.memberIds
    : [];
  const isGeneral = channel.type === "GENERAL";
  if (!isGeneral && !isAdmin && !members.includes(uid)) {
    throw new HttpsError(
      "permission-denied",
      "لست عضواً في هذه المحادثة. | You are not a member of this channel.",
    );
  }

  const rawText = typeof data?.text === "string" ? data.text.trim() : "";
  const attachmentUrl = sanitizeAttachmentUrl(data?.attachmentUrl);
  const attachmentName =
    typeof data?.attachmentName === "string"
      ? data.attachmentName.trim().slice(0, 180)
      : null;
  const attachmentType =
    typeof data?.attachmentType === "string"
      ? data.attachmentType.trim().slice(0, 80)
      : null;

  if (!rawText && !attachmentUrl) {
    throw new HttpsError(
      "invalid-argument",
      "الرسالة أو المرفق مطلوب. | Message text or attachment is required.",
    );
  }

  const cleanText = rawText.slice(0, MAX_MESSAGE_LEN);
  const replyTo =
    data?.replyTo && typeof data.replyTo === "object"
      ? {
          messageId: String(data.replyTo.messageId || "").slice(0, 64),
          senderName: String(data.replyTo.senderName || "").slice(0, 120),
          textPreview: String(data.replyTo.textPreview || "").slice(0, 160),
        }
      : null;

  const userDoc = await db.collection("users").doc(uid).get();
  const userData = userDoc.exists ? userDoc.data()! : {};
  const senderNameAr = String(
    userData.userNameAr || context.auth.token.userNameAr || uid,
  );
  const senderNameEn = String(
    userData.userNameEn || context.auth.token.userNameEn || senderNameAr,
  );
  const senderRole = String(userData.role || context.auth.token.role || "REP");

  const rawClientMsgId =
    typeof data?.clientMessageId === "string"
      ? data.clientMessageId
          .trim()
          .replace(/[^a-zA-Z0-9_-]/g, "")
          .slice(0, 64)
      : "";
  const messageId =
    rawClientMsgId.length >= 8
      ? rawClientMsgId
      : `msg_${Date.now()}_${uuidv4().substring(0, 6)}`;
  const nowIso = new Date().toISOString();
  const previewText =
    cleanText.slice(0, 140) ||
    (attachmentName ? `📎 ${attachmentName}` : "📎 Attachment");

  await Promise.all([
    channelRef.collection("messages").doc(messageId).set({
      messageId,
      channelId,
      senderId: uid,
      senderNameAr,
      senderNameEn,
      senderRole,
      text: cleanText,
      attachmentUrl,
      attachmentName,
      attachmentType,
      replyTo,
      createdAt: nowIso,
    }),
    channelRef.update({
      lastMessageText: previewText,
      lastMessageAt: nowIso,
      lastMessageSenderId: uid,
      lastMessageSenderName: senderNameAr,
      updatedAt: FieldValue.serverTimestamp(),
    }),
  ]);

  // Send instant push notification to recipients (for DMs and group channels; cap at 50 to stay fast)
  if (!isGeneral) {
    const recipients = members.filter((m) => m !== uid).slice(0, 50);
    const titleAr =
      channel.type === "DM"
        ? `رسالة من ${senderNameAr}`
        : `${channel.nameAr || "قناة"} • ${senderNameAr}`;
    const titleEn =
      channel.type === "DM"
        ? `Message from ${senderNameEn}`
        : `${channel.nameEn || "Channel"} • ${senderNameEn}`;

    await Promise.allSettled(
      recipients.map((targetUid) =>
        sendNotificationInternal(
          targetUid,
          titleAr,
          titleEn,
          previewText,
          previewText,
          {
            type: "INTERNAL_CHAT",
            channelId,
            messageId,
          },
        ),
      ),
    );
  }

  return { ok: true, messageId, channelId, createdAt: nowIso };
});
