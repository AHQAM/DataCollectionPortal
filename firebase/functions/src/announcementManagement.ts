import { FieldValue } from "firebase-admin/firestore";
import { v4 as uuidv4 } from "uuid";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import { sanitizeVisibility } from "./config/workflowResolver";
import { dispatchWebhookEventInternal } from "./webhookEngine";

export const VALID_ANNOUNCEMENT_CATEGORIES = [
  "HR",
  "SALES",
  "MERCHANDISING",
  "IT",
  "OPERATIONS",
  "GENERAL",
] as const;

export const VALID_ANNOUNCEMENT_PRIORITIES = [
  "INFO",
  "IMPORTANT",
  "URGENT",
] as const;

type AnnouncementCategory = (typeof VALID_ANNOUNCEMENT_CATEGORIES)[number];
type AnnouncementPriority = (typeof VALID_ANNOUNCEMENT_PRIORITIES)[number];

const MAX_TITLE_LEN = 180;
const MAX_BODY_LEN = 8000;

function checkAnnouncementManager(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }
  const token = context.auth.token;
  if (
    token.role !== USER_ROLES.ADMIN &&
    token.canManageProcedures !== true &&
    token.canManageOrg !== true
  ) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إدارة التعميمات والسياسات مطلوبة. | Announcement management permission required.",
    );
  }
}

function userMatchesAnnouncementVisibility(
  userData: Record<string, unknown>,
  visibility: {
    departmentIds?: string[];
    branchIds?: string[];
    roleIds?: string[];
  },
): boolean {
  const depts = visibility.departmentIds || [];
  const branches = visibility.branchIds || [];
  const roles = visibility.roleIds || [];

  if (
    depts.length > 0 &&
    (typeof userData.departmentId !== "string" ||
      !depts.includes(userData.departmentId))
  ) {
    return false;
  }
  if (
    branches.length > 0 &&
    (typeof userData.branchId !== "string" ||
      !branches.includes(userData.branchId))
  ) {
    return false;
  }
  if (roles.length > 0) {
    const userRoles = Array.isArray(userData.customRoleIds)
      ? userData.customRoleIds
      : [];
    const matched = roles.some(
      (r) => userRoles.includes(r) || userData.role === r,
    );
    if (!matched) return false;
  }
  return true;
}

/**
 * saveAnnouncement — creates or updates a company announcement / SOP memo / policy circular.
 */
export const saveAnnouncement = onCallGen2(async (data, context) => {
  checkAnnouncementManager(context);

  const {
    announcementId,
    titleAr,
    titleEn,
    bodyAr,
    bodyEn,
    category,
    priority,
    isPinned,
    requireAcknowledgement,
    attachmentUrl,
    attachmentName,
    visibility,
    expiresAt,
  } = data || {};

  if (typeof titleAr !== "string" || !titleAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "عنوان التعميم بالعربية مطلوب. | Arabic announcement title is required.",
    );
  }
  if (typeof bodyAr !== "string" || !bodyAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "نص التعميم بالعربية مطلوب. | Arabic announcement body is required.",
    );
  }

  const cleanCategory: AnnouncementCategory =
    typeof category === "string" &&
    (VALID_ANNOUNCEMENT_CATEGORIES as readonly string[]).includes(category)
      ? (category as AnnouncementCategory)
      : "GENERAL";

  const cleanPriority: AnnouncementPriority =
    typeof priority === "string" &&
    (VALID_ANNOUNCEMENT_PRIORITIES as readonly string[]).includes(priority)
      ? (priority as AnnouncementPriority)
      : "INFO";

  const cleanVisibility = sanitizeVisibility(visibility);
  let cleanExpiresAt: string | null = null;
  if (typeof expiresAt === "string" && expiresAt.trim()) {
    const ms = Date.parse(expiresAt.trim());
    if (Number.isNaN(ms)) {
      throw new HttpsError(
        "invalid-argument",
        "expiresAt must be a valid ISO date.",
      );
    }
    cleanExpiresAt = new Date(ms).toISOString();
  }

  const cleanAttachUrl =
    typeof attachmentUrl === "string" &&
    (attachmentUrl.trim().startsWith("https://") ||
      attachmentUrl.trim().startsWith("http://"))
      ? attachmentUrl.trim().slice(0, 2048)
      : null;
  const cleanAttachName =
    cleanAttachUrl &&
    typeof attachmentName === "string" &&
    attachmentName.trim()
      ? attachmentName.trim().slice(0, 180)
      : null;

  const uid = context.auth!.uid;
  const userDoc = await db.collection("users").doc(uid).get();
  const userData = userDoc.exists ? userDoc.data()! : {};
  const authorNameAr = String(
    userData.userNameAr || context.auth!.token.userNameAr || uid,
  );
  const authorNameEn = String(
    userData.userNameEn || context.auth!.token.userNameEn || authorNameAr,
  );

  const nowIso = new Date().toISOString();
  const isUpdate =
    typeof announcementId === "string" && announcementId.trim().length > 0;
  const docId = isUpdate
    ? announcementId.trim().slice(0, 64)
    : `ANN-${uuidv4().substring(0, 10).toUpperCase()}`;

  const ref = db.collection("announcements").doc(docId);

  if (isUpdate) {
    const existing = await ref.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "Announcement not found.");
    }
    await ref.update({
      titleAr: titleAr.trim().slice(0, MAX_TITLE_LEN),
      titleEn:
        typeof titleEn === "string" && titleEn.trim()
          ? titleEn.trim().slice(0, MAX_TITLE_LEN)
          : titleAr.trim().slice(0, MAX_TITLE_LEN),
      bodyAr: bodyAr.trim().slice(0, MAX_BODY_LEN),
      bodyEn:
        typeof bodyEn === "string" && bodyEn.trim()
          ? bodyEn.trim().slice(0, MAX_BODY_LEN)
          : bodyAr.trim().slice(0, MAX_BODY_LEN),
      category: cleanCategory,
      priority: cleanPriority,
      isPinned: Boolean(isPinned),
      requireAcknowledgement: Boolean(requireAcknowledgement),
      attachmentUrl: cleanAttachUrl,
      attachmentName: cleanAttachName,
      visibility: cleanVisibility,
      expiresAt: cleanExpiresAt,
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    await ref.set({
      announcementId: docId,
      titleAr: titleAr.trim().slice(0, MAX_TITLE_LEN),
      titleEn:
        typeof titleEn === "string" && titleEn.trim()
          ? titleEn.trim().slice(0, MAX_TITLE_LEN)
          : titleAr.trim().slice(0, MAX_TITLE_LEN),
      bodyAr: bodyAr.trim().slice(0, MAX_BODY_LEN),
      bodyEn:
        typeof bodyEn === "string" && bodyEn.trim()
          ? bodyEn.trim().slice(0, MAX_BODY_LEN)
          : bodyAr.trim().slice(0, MAX_BODY_LEN),
      category: cleanCategory,
      priority: cleanPriority,
      status: "Draft",
      isPinned: Boolean(isPinned),
      requireAcknowledgement: Boolean(requireAcknowledgement),
      attachmentUrl: cleanAttachUrl,
      attachmentName: cleanAttachName,
      visibility: cleanVisibility,
      expiresAt: cleanExpiresAt,
      ackCount: 0,
      createdBy: uid,
      createdByNameAr: authorNameAr,
      createdByNameEn: authorNameEn,
      createdAt: nowIso,
      publishedAt: null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await logAuditSafe({
    userId: uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: isUpdate ? "ANNOUNCEMENT_UPDATED" : "ANNOUNCEMENT_CREATED",
    entityType: "SYSTEM",
    entityId: docId,
    details: { category: cleanCategory, priority: cleanPriority },
  });

  return { success: true, announcementId: docId };
});

/**
 * publishAnnouncement — publishes an announcement and optionally sends targeted push notifications
 * for IMPORTANT/URGENT circulars.
 */
export const publishAnnouncement = onCallGen2(async (data, context) => {
  checkAnnouncementManager(context);

  const { announcementId, notifyUsers } = data || {};
  if (typeof announcementId !== "string" || !announcementId.trim()) {
    throw new HttpsError("invalid-argument", "announcementId is required.");
  }

  const ref = db.collection("announcements").doc(announcementId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Announcement not found.");
  }

  const ann = snap.data()!;
  const nowIso = new Date().toISOString();

  await ref.update({
    status: "Published",
    publishedAt: ann.publishedAt || nowIso,
    updatedAt: FieldValue.serverTimestamp(),
  });

  let notifiedCount = 0;
  const shouldNotify =
    notifyUsers === true ||
    (notifyUsers !== false &&
      (ann.priority === "IMPORTANT" || ann.priority === "URGENT"));

  if (shouldNotify) {
    const usersSnap = await db
      .collection("users")
      .where("isActive", "==", true)
      .limit(500)
      .get();
    const targetIds = usersSnap.docs
      .filter((d) =>
        userMatchesAnnouncementVisibility(
          d.data() as Record<string, unknown>,
          ann.visibility || {},
        ),
      )
      .map((d) => d.id);

    const prefixAr = ann.priority === "URGENT" ? "تعميم عاجل" : "تعميم داخلي";
    const prefixEn =
      ann.priority === "URGENT" ? "Urgent Notice" : "Company Announcement";

    await Promise.allSettled(
      targetIds.map((uid) =>
        sendNotificationInternal(
          uid,
          `${prefixAr}: ${ann.titleAr}`,
          `${prefixEn}: ${ann.titleEn || ann.titleAr}`,
          ann.requireAcknowledgement
            ? "يرجى الاطلاع وتأكيد قراءة هذا التعميم في بوابة الشركة."
            : String(ann.bodyAr || "").slice(0, 140),
          ann.requireAcknowledgement
            ? "Please review and acknowledge this notice in the Company Hub."
            : String(ann.bodyEn || ann.bodyAr || "").slice(0, 140),
          {
            type: "COMPANY_ANNOUNCEMENT",
            announcementId: ref.id,
            priority: String(ann.priority || "INFO"),
          },
        ),
      ),
    );
    notifiedCount = targetIds.length;
  }

  await Promise.allSettled([
    logAuditSafe({
      userId: context.auth!.uid,
      userRole: context.auth!.token.role || "ADMIN",
      action: "ANNOUNCEMENT_PUBLISHED",
      entityType: "SYSTEM",
      entityId: ref.id,
      details: { notifiedCount },
    }),
    dispatchWebhookEventInternal("announcement.published", {
      announcementId: ref.id,
      titleAr: ann.titleAr || "",
      titleEn: ann.titleEn || ann.titleAr || "",
      category: ann.category || "GENERAL",
      priority: ann.priority || "INFO",
      requireAcknowledgement: Boolean(ann.requireAcknowledgement),
      notifiedCount,
    }),
  ]);

  return { success: true, notifiedCount };
});

/**
 * archiveAnnouncement — archives a published or draft announcement without deleting ack receipts.
 */
export const archiveAnnouncement = onCallGen2(async (data, context) => {
  checkAnnouncementManager(context);

  const { announcementId } = data || {};
  if (typeof announcementId !== "string" || !announcementId.trim()) {
    throw new HttpsError("invalid-argument", "announcementId is required.");
  }

  const ref = db.collection("announcements").doc(announcementId.trim());
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Announcement not found.");
  }

  await ref.update({
    status: "Archived",
    isPinned: false,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "ANNOUNCEMENT_ARCHIVED",
    entityType: "SYSTEM",
    entityId: ref.id,
  });

  return { success: true };
});

/**
 * acknowledgeAnnouncement — records an idempotent, auditable employee read receipt.
 */
export const acknowledgeAnnouncement = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { announcementId } = data || {};
  if (typeof announcementId !== "string" || !announcementId.trim()) {
    throw new HttpsError("invalid-argument", "announcementId is required.");
  }

  const uid = context.auth.uid;
  const cleanId = announcementId.trim();
  const annRef = db.collection("announcements").doc(cleanId);
  const ackId = `${cleanId}_${uid}`;
  const ackRef = db.collection("announcementAcks").doc(ackId);

  const userDoc = await db.collection("users").doc(uid).get();
  const userData = userDoc.exists ? userDoc.data()! : {};
  const nowIso = new Date().toISOString();

  const result = await db.runTransaction(async (tx) => {
    const [annSnap, ackSnap] = await Promise.all([
      tx.get(annRef),
      tx.get(ackRef),
    ]);
    if (!annSnap.exists) {
      throw new HttpsError("not-found", "Announcement not found.");
    }
    const ann = annSnap.data()!;
    if (ann.status !== "Published") {
      throw new HttpsError(
        "failed-precondition",
        "لا يمكن تأكيد تعميم غير منشور. | Announcement is not published.",
      );
    }

    if (ackSnap.exists) {
      return {
        alreadyAcknowledged: true,
        acknowledgedAt: String(ackSnap.data()?.acknowledgedAt || nowIso),
      };
    }

    tx.set(ackRef, {
      ackId,
      announcementId: cleanId,
      userId: uid,
      userNameAr: String(
        userData.userNameAr || context.auth!.token.userNameAr || uid,
      ),
      userNameEn: String(
        userData.userNameEn ||
          userData.userNameAr ||
          context.auth!.token.userNameEn ||
          uid,
      ),
      departmentId:
        userData.departmentId || context.auth!.token.departmentId || null,
      branchId: userData.branchId || context.auth!.token.branchId || null,
      acknowledgedAt: nowIso,
    });

    tx.update(annRef, {
      ackCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { alreadyAcknowledged: false, acknowledgedAt: nowIso };
  });

  return { success: true, ...result };
});
