import { db } from "./config/db";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import { logAuditSafe } from "./auditLogger";
import {
  assertAdminOrSupervisor,
  assertRequestBranchScope,
} from "./config/access";
import { BatchOp, commitChunkedBatch } from "./config/batch";

const DRAFT_UPDATE_ALLOWED_FIELDS = new Set([
  "titleAr",
  "titleEn",
  "descriptionAr",
  "descriptionEn",
  "dueAt",
  "startAt",
  "priority",
  "category",
  "tags",
  "requestType",
  "allowEditAfterSubmit",
  "allowEditAfterDueDate",
  "requireSupervisorApproval",
  "completionRule",
  "targetRegions",
]);

const ADMIN_ONLY_DRAFT_FIELDS = new Set([
  "branchId",
  "targetBranches",
  "requestCode",
]);

export const createRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const {
    titleAr,
    titleEn,
    descriptionAr,
    descriptionEn,
    dueDate,
    targetBranches,
    requestCode,
    requestType,
    priority,
    category,
    tags,
    allowEditAfterSubmit,
    allowEditAfterDueDate,
    requireSupervisorApproval,
  } = data;

  if (!titleAr) {
    throw new HttpsError("invalid-argument", "Title (Ar) is required.");
  }

  const callerId = context.auth!.uid;
  const callerUserDoc = await db.collection("users").doc(callerId).get();
  const callerUserData = callerUserDoc.exists ? callerUserDoc.data() : null;
  const callerRole =
    callerUserData?.role || (context.auth!.token.role as string) || "ADMIN";
  const callerName =
    callerUserData?.userNameAr ||
    callerUserData?.username ||
    callerUserData?.userNo ||
    "User";
  const callerBranchId =
    callerUserData?.branchId ||
    (context.auth!.token.branchId as string) ||
    null;
  const callerBranchNameAr = callerUserData?.branchNameAr || "";

  const isSupervisor = callerRole === "SUPERVISOR";
  const finalBranchId = isSupervisor
    ? callerBranchId
    : targetBranches && targetBranches.length === 1
      ? targetBranches[0]
      : data.branchId || null;

  const finalTargetBranches: string[] =
    isSupervisor && callerBranchId ? [callerBranchId] : targetBranches || [];

  const requestId =
    "REQ-" + Math.random().toString(36).substring(2, 8).toUpperCase();
  const finalRequestCode =
    requestCode || "REQ-" + Math.floor(100 + Math.random() * 900);

  const requestRef = db.collection("requests").doc(requestId);

  await requestRef.set({
    requestId: requestId,
    activityId: requestId,
    requestCode: finalRequestCode,
    titleAr,
    titleEn: titleEn || titleAr,
    descriptionAr: descriptionAr || "",
    descriptionEn: descriptionEn || "",
    requestType: requestType || "per_record",
    status: "Draft",
    priority: priority || "Normal",
    category: category || "General Field Survey",
    tags: tags || ["ميداني"],
    startAt: new Date().toISOString(),
    dueAt: dueDate
      ? Timestamp.fromDate(new Date(dueDate)).toDate().toISOString()
      : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    allowEditAfterSubmit: allowEditAfterSubmit ?? true,
    allowEditAfterDueDate: allowEditAfterDueDate ?? false,
    requireSupervisorApproval: requireSupervisorApproval ?? false,
    completionRule: "all_required_fields",
    formSchemaVersion: 1,
    totalRecords: 0,
    totalAssignments: 0,
    branchId: finalBranchId,
    branchNameAr: callerBranchNameAr,
    targetBranches: finalTargetBranches,
    targetRegions: data.targetRegions || [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: callerId,
    creatorName: callerName,
    creatorRole: callerRole,
    creatorBranchId: callerBranchId,
    creatorBranchNameAr: callerBranchNameAr,
  });

  return { success: true, requestId: requestId, activityId: requestId };
});

export const updateDraftRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId, updates } = data;
  if (
    !requestId ||
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "requestId and updates are required.",
    );
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();

  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }

  const requestData = requestDoc.data();
  assertRequestBranchScope(context, requestData);

  if (requestData?.status !== "Draft" && requestData?.status !== "draft") {
    throw new HttpsError(
      "failed-precondition",
      "Can only update draft requests.",
    );
  }

  const isAdmin = context.auth!.token.role === USER_ROLES.ADMIN;
  const safeUpdates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(
    updates as Record<string, unknown>,
  )) {
    if (
      DRAFT_UPDATE_ALLOWED_FIELDS.has(key) ||
      (isAdmin && ADMIN_ONLY_DRAFT_FIELDS.has(key))
    ) {
      safeUpdates[key] = value;
    }
  }

  if (Object.keys(safeUpdates).length === 0) {
    throw new HttpsError(
      "invalid-argument",
      "No allowed draft fields were provided.",
    );
  }

  await requestRef.update({
    ...safeUpdates,
    updatedAt: new Date().toISOString(),
  });

  return { success: true };
});

export const publishRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId } = data;
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();

  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }

  const requestData = requestDoc.data()!;
  assertRequestBranchScope(context, requestData);

  const updates: any = {
    status: "Published",
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    publishedBy: context.auth!.uid,
  };

  if (!requestData.schemaSnapshot) {
    const fieldsSnapshot = await db
      .collection("request_fields")
      .where("requestId", "==", requestId)
      .get();

    const fieldsArray = fieldsSnapshot.docs
      .map((doc) => doc.data())
      .sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0));
    updates.schemaSnapshot = fieldsArray;
    updates.formSchemaVersion = (requestData.formSchemaVersion || 0) + 1;
  }

  await requestRef.update(updates);

  // Send notifications to all assigned users or matching target users
  try {
    const userIdsToNotify = new Set<string>();

    const assignmentsSnap = await db
      .collection("assignments")
      .where("requestId", "==", requestId)
      .where("assignmentStatus", "==", "Active")
      .get();

    assignmentsSnap.docs.forEach((doc) => {
      const data = doc.data();
      if (data.userId) userIdsToNotify.add(data.userId);
    });

    // If no direct assignments, notify active reps in target branches / regions
    if (userIdsToNotify.size === 0) {
      const targetBranches: string[] = requestData.targetBranches || [];
      const targetRegions: string[] = requestData.targetRegions || [];

      let usersQuery = db
        .collection("users")
        .where("isActive", "==", true)
        .where("role", "==", "REP");

      if (targetBranches.length > 0 && targetBranches.length <= 30) {
        usersQuery = usersQuery.where("branchId", "in", targetBranches);
      }

      const usersSnap = await usersQuery.get();
      usersSnap.docs.forEach((uDoc) => {
        const uData = uDoc.data();
        if (targetRegions.length > 0) {
          if (uData.regionNo && targetRegions.includes(uData.regionNo)) {
            userIdsToNotify.add(uDoc.id);
          }
        } else {
          userIdsToNotify.add(uDoc.id);
        }
      });
    }

    const titleAr = `تم نشر الطلب: ${requestData.titleAr}`;
    const titleEn = `Request Published: ${requestData.titleEn}`;
    const bodyAr = `الطلب متاح الآن لجمع البيانات.`;
    const bodyEn = `The request is now available for data collection.`;

    const notificationPromises = Array.from(userIdsToNotify).map((uid) =>
      sendNotificationInternal(uid, titleAr, titleEn, bodyAr, bodyEn, {
        requestId,
        type: "REQUEST_PUBLISHED",
      }),
    );

    await Promise.allSettled(notificationPromises);
  } catch (error) {
    console.error(
      `Failed to send notifications for requestId ${requestId}`,
      error,
    );
  }

  return { success: true };
});

export const closeRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId } = data;
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();
  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }
  assertRequestBranchScope(context, requestDoc.data());

  await requestRef.update({
    status: "Closed",
    closedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return { success: true };
});

export const archiveRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId } = data;
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();
  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }
  assertRequestBranchScope(context, requestDoc.data());

  await requestRef.update({
    status: "Archived",
    archivedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  return { success: true };
});

export const reopenRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId } = data;
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();
  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }
  assertRequestBranchScope(context, requestDoc.data());

  await requestRef.update({
    status: "Published",
    updatedAt: new Date().toISOString(),
  });

  return { success: true };
});

export const cloneRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId } = data;
  if (!requestId) {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const srcRef = db.collection("requests").doc(requestId);
  const srcDoc = await srcRef.get();

  if (!srcDoc.exists) {
    throw new HttpsError("not-found", "Source request not found.");
  }

  const srcData = srcDoc.data()!;
  assertRequestBranchScope(context, srcData);
  const newRequestId =
    "REQ-" + Math.random().toString(36).substring(2, 8).toUpperCase();
  const finalRequestCode = (srcData.requestCode || "REQ") + "-COPY";

  const newRequestRef = db.collection("requests").doc(newRequestId);

  const newRequestData = {
    ...srcData,
    requestId: newRequestId,
    activityId: newRequestId,
    requestCode: finalRequestCode,
    titleAr: `${srcData.titleAr || ""} (نسخة)`.trim(),
    titleEn: `${srcData.titleEn || ""} (Copy)`.trim(),
    status: "Draft",
    totalRecords: 0,
    totalAssignments: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: context.auth!.uid,
    publishedAt: null,
    closedAt: null,
    archivedAt: null,
  };

  const ops: BatchOp[] = [
    { type: "set", ref: newRequestRef, data: newRequestData },
  ];

  // Copy request fields
  const fieldsSnapshot = await db
    .collection("request_fields")
    .where("requestId", "==", requestId)
    .get();

  fieldsSnapshot.docs.forEach((doc) => {
    const fData = doc.data();
    const newFieldRef = db.collection("request_fields").doc();
    ops.push({
      type: "set",
      ref: newFieldRef,
      data: {
        ...fData,
        fieldId: newFieldRef.id,
        requestId: newRequestId,
        activityId: newRequestId,
        updatedAt: FieldValue.serverTimestamp(),
      },
    });
  });

  await commitChunkedBatch(ops);

  return {
    success: true,
    requestId: newRequestId,
    activityId: newRequestId,
    messageAr: "تم نسخ الطلب بنجاح كمسودة جديدة.",
    messageEn: "Request cloned successfully as a new draft.",
  };
});

export const deleteRequest = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);
  const { requestId } = data || {};
  if (!requestId || typeof requestId !== "string") {
    throw new HttpsError("invalid-argument", "requestId is required.");
  }

  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();
  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }
  assertRequestBranchScope(context, requestDoc.data());

  // Chunked batch delete fields, assignments, records, responses, and the request itself
  const ops: BatchOp[] = [];

  // 1. Delete request fields
  const fieldsSnap = await db
    .collection("request_fields")
    .where("requestId", "==", requestId)
    .get();
  fieldsSnap.docs.forEach((doc) => ops.push({ type: "delete", ref: doc.ref }));

  // 2. Delete assignments
  const asgSnap = await db
    .collection("assignments")
    .where("requestId", "==", requestId)
    .get();
  asgSnap.docs.forEach((doc) => ops.push({ type: "delete", ref: doc.ref }));

  // 3. Delete records
  const recSnap = await db
    .collection("records")
    .where("requestId", "==", requestId)
    .get();
  recSnap.docs.forEach((doc) => ops.push({ type: "delete", ref: doc.ref }));

  // 4. Delete responses (avoid orphaned responses)
  const respSnap = await db
    .collection("responses")
    .where("requestId", "==", requestId)
    .get();
  respSnap.docs.forEach((doc) => ops.push({ type: "delete", ref: doc.ref }));

  // 5. Delete the request document
  ops.push({ type: "delete", ref: requestRef });

  await commitChunkedBatch(ops);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "REQUEST_DELETED",
    entityType: "REQUEST",
    entityId: requestId,
  });

  return { success: true };
});
