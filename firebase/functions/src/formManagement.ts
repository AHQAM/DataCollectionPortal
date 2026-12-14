import { db } from "./config/db";
import { FieldValue } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import {
  assertAdminOrSupervisor,
  assertRequestBranchScope,
} from "./config/access";
import { BatchOp, commitChunkedBatch } from "./config/batch";

export const saveRequestFields = onCallGen2(async (data, context) => {
  assertAdminOrSupervisor(context);

  const { requestId, fields } = data || {};

  if (!requestId || !fields || !Array.isArray(fields)) {
    throw new HttpsError(
      "invalid-argument",
      "requestId and a fields array are required.",
    );
  }

  // Validate the request exists, is in caller's scope, and is in draft state
  const requestRef = db.collection("requests").doc(requestId);
  const requestDoc = await requestRef.get();

  if (!requestDoc.exists) {
    throw new HttpsError("not-found", "Request not found.");
  }

  const requestData = requestDoc.data();
  assertRequestBranchScope(context, requestData);

  if (requestData?.status !== "draft" && requestData?.status !== "Draft") {
    throw new HttpsError(
      "failed-precondition",
      "Can only edit fields for draft requests.",
    );
  }

  const ops: BatchOp[] = [];

  // Delete existing fields first to avoid orphans
  const existingFields = await db
    .collection("request_fields")
    .where("requestId", "==", requestId)
    .get();
  existingFields.forEach((doc) => {
    ops.push({ type: "delete", ref: doc.ref });
  });

  // Add new fields
  fields.forEach((field, index) => {
    const fieldRef = db.collection("request_fields").doc();
    ops.push({
      type: "set",
      ref: fieldRef,
      data: {
        ...field,
        requestId,
        activityId: requestId,
        orderIndex: index,
        updatedAt: FieldValue.serverTimestamp(),
      },
    });
  });

  await commitChunkedBatch(ops);

  return { success: true };
});
