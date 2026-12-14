import { FieldValue } from "firebase-admin/firestore";
import { createHash } from "crypto";
import { onCallGen2, HttpsError } from "./config/gen2";
import { db } from "./config/db";
import { USER_ROLES } from "./roles";
import { logAuditSafe } from "./auditLogger";
import { assertSupervisorBranchScope } from "./config/access";

function parseTimestampMillis(ts: any): number | null {
  if (!ts) return null;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number")
    return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1000000);
  if (typeof ts === "string") {
    const parsed = Date.parse(ts);
    return isNaN(parsed) ? null : parsed;
  }

  if (typeof ts === "number") return ts;
  return null;
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${stableSerialize(
            (value as Record<string, unknown>)[key],
          )}`,
      )
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_FORM_DATA_BYTES = 256 * 1024;

function isValidIdentifier(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH
  );
}

export const submitResponse = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const {
    requestId,
    recordId,
    activityId,
    formData,
    submittedAt,
    clientUpdatedAt,
    idempotencyKey,
  } = data || {};
  if (
    !isValidIdentifier(requestId) ||
    !isValidIdentifier(recordId) ||
    !formData ||
    typeof formData !== "object" ||
    Array.isArray(formData)
  ) {
    throw new HttpsError("invalid-argument", "Invalid response payload.");
  }
  if (
    Buffer.byteLength(JSON.stringify(formData), "utf8") > MAX_FORM_DATA_BYTES
  ) {
    throw new HttpsError("invalid-argument", "Response payload is too large.");
  }
  if (
    idempotencyKey !== undefined &&
    (typeof idempotencyKey !== "string" ||
      idempotencyKey.length < 1 ||
      idempotencyKey.length > 200)
  ) {
    throw new HttpsError("invalid-argument", "Invalid idempotency key.");
  }

  const submissionIdempotencyKey =
    idempotencyKey || `${context.auth.uid}:${requestId}:${recordId}`;
  const idempotencyFingerprint = createHash("sha256")
    .update(
      stableSerialize({
        activityId: activityId || requestId,
        formData,
        recordId,
        requestId,
        submittedBy: context.auth.uid,
      }),
    )
    .digest("hex");

  const recordRef = db.collection("records").doc(recordId);
  const record = await recordRef.get();

  let recData: FirebaseFirestore.DocumentData;
  const isNewRecord = !record.exists;

  if (isNewRecord) {
    const requestDoc = await db.collection("requests").doc(requestId).get();
    if (!requestDoc.exists) {
      throw new HttpsError("not-found", "Request not found.");
    }
    const reqData = requestDoc.data()!;
    const userDoc = await db.collection("users").doc(context.auth.uid).get();
    const userData = userDoc.exists ? userDoc.data() : null;

    recData = {
      recordId,
      requestId,
      assignmentId: "UNASSIGNED",
      assignedUserId: context.auth.uid,
      assignedRegionNo: userData?.regionNo || context.auth.token.regionNo || "",
      targetId: formData.targetId || formData.storeNo || recordId,
      targetName:
        formData.targetName ||
        formData.storeName ||
        formData.clientName ||
        "عميل ميداني",
      branchId:
        userData?.branchId ||
        context.auth.token.branchId ||
        reqData.targetBranches?.[0] ||
        "",
      branchName: userData?.branchNameAr || "",
      regionNo: userData?.regionNo || context.auth.token.regionNo || "",
      userNo: userData?.userNo || userData?.username || "",
      userName:
        userData?.userNameAr ||
        userData?.userNameEn ||
        context.auth.token.name ||
        "",
      rawData: formData,
      recordStatus: "Submitted",
      completionPercent: 100,
      startedAt: submittedAt || new Date().toISOString(),
      submittedAt: submittedAt || new Date().toISOString(),
      completedAt: submittedAt || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } else {
    recData = record.data()!;
    const userRole = context.auth.token.role;

    // Allow Rep assigned to record, Supervisor within branch scope, or Admin
    if (userRole === USER_ROLES.SUPERVISOR) {
      assertSupervisorBranchScope(context, recData.branchId);
    } else if (userRole !== USER_ROLES.ADMIN) {
      if (
        recData.assignedUserId &&
        recData.assignedUserId !== context.auth.uid
      ) {
        throw new HttpsError(
          "permission-denied",
          "Record is not assigned to this user.",
        );
      }
    }
  }

  const responseRef = db.collection("responses").doc(recordId);
  const idempotencyRef =
    idempotencyKey === undefined
      ? null
      : db
          .collection("responseIdempotencyKeys")
          .doc(
            createHash("sha256")
              .update(`${context.auth.uid}:${submissionIdempotencyKey}`)
              .digest("hex"),
          );
  const now = FieldValue.serverTimestamp();

  const txResult = await db.runTransaction(async (transaction) => {
    // --- STEP 1: ALL READS MUST OCCUR BEFORE ANY WRITES ---
    const idempotencyDoc = idempotencyRef
      ? await transaction.get(idempotencyRef)
      : null;
    if (idempotencyDoc?.exists) {
      const stored = idempotencyDoc.data()!;
      if (stored.fingerprint !== idempotencyFingerprint) {
        throw new HttpsError(
          "already-exists",
          "Idempotency key has already been used for different data.",
        );
      }
      return stored.result;
    }

    const recordDoc = await transaction.get(recordRef);
    const isDocNew = !recordDoc.exists;
    const currentRecData = isDocNew ? recData : recordDoc.data()!;

    if (
      idempotencyRef === null &&
      !isDocNew &&
      currentRecData.lastSubmissionIdempotencyKey === submissionIdempotencyKey
    ) {
      return {
        success: true,
        duplicate: true,
        responseId: responseRef.id,
      };
    }

    let asgDoc: FirebaseFirestore.DocumentSnapshot | null = null;
    let asgRef: FirebaseFirestore.DocumentReference | null = null;
    const assignmentId = currentRecData.assignmentId;
    if (assignmentId && assignmentId !== "UNASSIGNED") {
      asgRef = db.collection("assignments").doc(assignmentId);
      asgDoc = await transaction.get(asgRef);
    }

    // --- STEP 2: ALL WRITES AFTER ALL READS ---
    // Check Last-Write-Wins (LWW) conflict
    let isConflict = false;
    if (!isDocNew && clientUpdatedAt) {
      const serverMs = parseTimestampMillis(
        currentRecData.updatedAt || currentRecData.lastSavedAt,
      );
      const clientMs = parseTimestampMillis(clientUpdatedAt || submittedAt);
      if (serverMs !== null && clientMs !== null && serverMs > clientMs) {
        if (
          currentRecData.recordStatus === "Submitted" ||
          currentRecData.recordStatus === "Completed"
        ) {
          isConflict = true;
        }
      }
    }

    if (isConflict) {
      const result = {
        success: true,
        conflict: true,
        responseId: responseRef.id,
        reason: "SERVER_NEWER_SUBMISSION",
      };
      transaction.set(
        responseRef,
        {
          responseId: responseRef.id,
          requestId,
          activityId: activityId || currentRecData.activityId || requestId,
          recordId,
          submittedBy: context.auth!.uid,
          branchId: currentRecData.branchId || "",
          data: formData,
          submittedAt: submittedAt || now,
          updatedAt: now,
          conflict: true,
          conflictReason: "SERVER_NEWER_SUBMISSION",
        },
        { merge: true },
      );
      if (idempotencyRef) {
        transaction.create(idempotencyRef, {
          fingerprint: idempotencyFingerprint,
          result,
          createdAt: now,
        });
      }
      return result;
    }

    // 1. Save response data
    transaction.set(
      responseRef,
      {
        responseId: responseRef.id,
        requestId,
        activityId: activityId || currentRecData.activityId || requestId,
        recordId,
        submittedBy: context.auth!.uid,
        branchId: currentRecData.branchId || "",
        data: formData,
        submittedAt: submittedAt || now,
        updatedAt: now,
      },
      { merge: true },
    );

    // 2. Update or create record
    if (isDocNew) {
      transaction.set(recordRef, {
        ...recData,
        lastSavedAt: now,
        lastSavedBy: context.auth!.uid,
        lastSubmissionIdempotencyKey: submissionIdempotencyKey,
        updatedAt: now,
      });
    } else {
      transaction.update(recordRef, {
        recordStatus: "Submitted",
        completionPercent: 100,
        submittedAt: submittedAt || now,
        completedAt: submittedAt || now,
        lastSavedAt: now,
        lastSavedBy: context.auth!.uid,
        lastSubmissionIdempotencyKey: submissionIdempotencyKey,
        updatedAt: now,
      });
    }

    // 3. Atomically update assignment progress if assigned
    if (asgRef && asgDoc && asgDoc.exists) {
      const asgData = asgDoc.data()!;
      const total = asgData.totalRecords || 1;
      // Concurrency protection: Only increment if record wasn't already Submitted/Completed
      if (
        currentRecData.recordStatus !== "Submitted" &&
        currentRecData.recordStatus !== "Completed"
      ) {
        const newCompleted = (asgData.completedRecords || 0) + 1;
        const newPending = Math.max(0, total - newCompleted);
        const progressPercent = Math.min(
          100,
          Math.round((newCompleted / total) * 100),
        );
        transaction.update(asgRef, {
          completedRecords: newCompleted,
          pendingRecords: newPending,
          progressPercent,
          completedAt: newCompleted >= total ? now : null,
          lastActivityAt: now,
          updatedAt: now,
        });
      }
    }

    const result = { success: true, responseId: responseRef.id };
    if (idempotencyRef) {
      transaction.create(idempotencyRef, {
        fingerprint: idempotencyFingerprint,
        result,
        createdAt: now,
      });
    }
    return result;
  });

  if (txResult?.conflict) {
    await logAuditSafe({
      userId: context.auth.uid,
      userRole: context.auth.token.role || "REP",
      action: "RECORD_SUBMISSION_CONFLICT_RESOLVED",
      entityType: "RECORD",
      entityId: recordId,
      details: { requestId, reason: txResult.reason },
    });
    return txResult;
  }

  await logAuditSafe({
    userId: context.auth.uid,
    userRole: context.auth.token.role || "REP",
    action: "RECORD_SUBMISSION_COMPLETED",
    entityType: "RECORD",
    entityId: recordId,
    details: { requestId, activityId, isNewRecord },
  });

  return txResult || { success: true, responseId: responseRef.id };
});

export const saveDraftResponse = onCallGen2(async (data, context) => {
  if (!context.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const { requestId, recordId, activityId, formData, clientUpdatedAt } =
    data || {};
  if (
    !isValidIdentifier(recordId) ||
    (requestId !== undefined && !isValidIdentifier(requestId)) ||
    !formData ||
    typeof formData !== "object" ||
    Array.isArray(formData)
  ) {
    throw new HttpsError("invalid-argument", "Invalid draft payload.");
  }
  if (
    Buffer.byteLength(JSON.stringify(formData), "utf8") > MAX_FORM_DATA_BYTES
  ) {
    throw new HttpsError("invalid-argument", "Draft payload is too large.");
  }

  const recordRef = db.collection("records").doc(recordId);
  const record = await recordRef.get();

  const isNewRecord = !record.exists;
  let recData: FirebaseFirestore.DocumentData | null = null;

  if (!isNewRecord) {
    const existingRec = record.data()!;
    const userRole = context.auth.token.role;
    if (userRole === USER_ROLES.SUPERVISOR) {
      assertSupervisorBranchScope(context, existingRec.branchId);
    } else if (userRole !== USER_ROLES.ADMIN) {
      if (
        existingRec.assignedUserId &&
        existingRec.assignedUserId !== context.auth.uid
      ) {
        throw new HttpsError(
          "permission-denied",
          "Record is not assigned to this user.",
        );
      }
    }
  }

  if (isNewRecord && requestId) {
    const userDoc = await db.collection("users").doc(context.auth.uid).get();
    const userData = userDoc.exists ? userDoc.data() : null;

    recData = {
      recordId,
      requestId,
      assignmentId: "UNASSIGNED",
      assignedUserId: context.auth.uid,
      assignedRegionNo: userData?.regionNo || context.auth.token.regionNo || "",
      targetId: formData.targetId || formData.storeNo || recordId,
      targetName:
        formData.targetName ||
        formData.storeName ||
        formData.clientName ||
        "مسودة عميل",
      branchId: userData?.branchId || context.auth.token.branchId || "",
      branchName: userData?.branchNameAr || "",
      regionNo: userData?.regionNo || context.auth.token.regionNo || "",
      userNo: userData?.userNo || userData?.username || "",
      userName:
        userData?.userNameAr ||
        userData?.userNameEn ||
        context.auth.token.name ||
        "",
      rawData: formData,
      recordStatus: "DraftSaved",
      completionPercent: 50,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const responseRef = db.collection("responses").doc(recordId);
  const now = FieldValue.serverTimestamp();

  const txResult = await db.runTransaction(async (transaction) => {
    // 1. ALL READS FIRST
    const recordDoc = await transaction.get(recordRef);
    const isExisting = recordDoc.exists;

    // Check conflict if existing
    if (isExisting) {
      const existingData = recordDoc.data() || {};
      const existingStatus = existingData.recordStatus;
      const isAlreadySubmitted =
        existingStatus === "Submitted" || existingStatus === "Completed";

      let isServerNewer = false;
      if (clientUpdatedAt) {
        const serverMs = parseTimestampMillis(
          existingData.updatedAt || existingData.lastSavedAt,
        );
        const clientMs = parseTimestampMillis(clientUpdatedAt);
        if (serverMs !== null && clientMs !== null && serverMs > clientMs) {
          isServerNewer = true;
        }
      }

      if (isAlreadySubmitted || isServerNewer) {
        return {
          success: true,
          conflict: true,
          reason: isAlreadySubmitted ? "RECORD_LOCKED" : "SERVER_NEWER",
        };
      }
    }

    // 2. ALL WRITES AFTER READS
    const currentRecordData = isExisting ? recordDoc.data() : recData;
    transaction.set(
      responseRef,
      {
        responseId: responseRef.id,
        requestId: requestId || currentRecordData?.requestId || "",
        activityId: activityId || currentRecordData?.activityId || "",
        recordId,
        submittedBy: context.auth!.uid,
        savedBy: context.auth!.uid,
        branchId:
          currentRecordData?.branchId || context.auth!.token.branchId || "",
        data: formData,
        updatedAt: now,
      },
      { merge: true },
    );

    if (!isExisting && recData) {
      transaction.set(recordRef, {
        ...recData,
        draftSavedAt: now,
        lastSavedAt: now,
        lastSavedBy: context.auth!.uid,
        updatedAt: now,
      });
    } else if (isExisting) {
      transaction.update(recordRef, {
        recordStatus: "DraftSaved",
        completionPercent: 50,
        draftSavedAt: now,
        lastSavedAt: now,
        lastSavedBy: context.auth!.uid,
        updatedAt: now,
      });
    }

    return { success: true };
  });

  if (txResult?.conflict) {
    await logAuditSafe({
      userId: context.auth.uid,
      userRole: context.auth.token.role || "REP",
      action: "RECORD_DRAFT_CONFLICT_RESOLVED",
      entityType: "RECORD",
      entityId: recordId,
      details: { requestId, reason: txResult.reason },
    });
  }

  return txResult || { success: true };
});
