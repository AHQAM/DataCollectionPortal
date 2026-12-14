import { db } from "./config/db";
import { FieldValue } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import { sendNotificationInternal } from "./notificationService";
import { USER_ROLES } from "./roles";
import {
  assertAdminOrSupervisor,
  assertSupervisorBranchScope,
} from "./config/access";
import { BatchOp, commitChunkedBatch } from "./config/batch";
import { logAuditSafe } from "./auditLogger";

const MAX_REASSIGN_RECORDS = 2000;

export const reassignRecords = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { recordIds, newUserId } = data || {};

  if (
    !recordIds ||
    !Array.isArray(recordIds) ||
    recordIds.length === 0 ||
    !newUserId ||
    typeof newUserId !== "string"
  ) {
    throw new HttpsError(
      "invalid-argument",
      "recordIds array and newUserId are required.",
    );
  }

  if (recordIds.length > MAX_REASSIGN_RECORDS) {
    throw new HttpsError(
      "invalid-argument",
      `Cannot reassign more than ${MAX_REASSIGN_RECORDS} records at once.`,
    );
  }

  if (
    recordIds.some(
      (id) =>
        typeof id !== "string" || id.trim().length === 0 || id.length > 128,
    )
  ) {
    throw new HttpsError("invalid-argument", "Invalid record ID in recordIds.");
  }

  // Check if new user exists and is a representative
  const userRef = db.collection("users").doc(newUserId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new HttpsError("not-found", "Target user not found.");
  }

  const targetUser = userDoc.data();
  if (targetUser?.role !== USER_ROLES.REP) {
    throw new HttpsError(
      "invalid-argument",
      "Target user must be a representative.",
    );
  }

  assertSupervisorBranchScope(context, targetUser?.branchId);

  const ops: BatchOp[] = [];

  // Load records and verify they are within caller's scope before reassigning
  for (const recordId of recordIds) {
    const recordRef = db.collection("records").doc(recordId);
    const recordDoc = await recordRef.get();

    if (recordDoc.exists) {
      const recData = recordDoc.data();
      assertSupervisorBranchScope(context, recData?.branchId);
      ops.push({
        type: "update",
        ref: recordRef,
        data: {
          assignedUserId: newUserId,
          assignedRegionNo: targetUser?.regionNo || targetUser?.username || "",
          updatedAt: FieldValue.serverTimestamp(),
        },
      });
    }
  }

  await commitChunkedBatch(ops);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "RECORDS_REASSIGNED",
    entityType: "RECORD",
    entityId: newUserId,
    details: { count: ops.length },
  });

  // Send notification to the new assigned user
  try {
    const titleAr = "تحديث المهام: تعيين سجلات جديدة";
    const titleEn = "Assignment Update: New Records Assigned";
    const bodyAr = `تم تعيين ${recordIds.length} سجل جديد لك.`;
    const bodyEn = `You have been assigned ${recordIds.length} new records.`;

    await sendNotificationInternal(
      newUserId,
      titleAr,
      titleEn,
      bodyAr,
      bodyEn,
      { count: recordIds.length.toString(), type: "RECORDS_REASSIGNED" },
    );
  } catch (error) {
    console.error(
      `Failed to send notification to user ${newUserId} after reassigning records.`,
      error,
    );
  }

  return { success: true, count: ops.length };
});
