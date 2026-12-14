import { db } from "./config/db";
import { FieldValue } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import { BatchOp, commitChunkedBatch } from "./config/batch";

function isDemoWipeAllowed(): boolean {
  if (process.env.ALLOW_DEMO_WIPE === "true") return true;
  if (
    process.env.FUNCTIONS_EMULATOR === "true" ||
    process.env.FIREBASE_EMULATOR_HUB === "true" ||
    process.env.NODE_ENV === "test"
  ) {
    return true;
  }
  const project =
    process.env.GCLOUD_PROJECT || process.env.FIREBASE_CONFIG || "";
  return project.includes("staging") || project.includes("demo");
}

/**
 * Cloud Function: wipeDemoData
 *
 * Super-Admin only: Wipes demo/test responses and resets records/assignments.
 * Restricted to non-production environments (or explicit ALLOW_DEMO_WIPE=true)
 * and requires strict confirmation token: 'CONFIRM_WIPE_DEMO_DATA'.
 */
export const wipeDemoData = onCallGen2(async (data, context) => {
  if (!context.auth || context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية المسؤول مطلوبة. | Admin permission required.",
    );
  }

  if (!isDemoWipeAllowed()) {
    throw new HttpsError(
      "failed-precondition",
      "تفريغ البيانات غير متاح في بيئة الإنتاج. | Demo wipe is disabled in production.",
    );
  }

  const { confirmationToken, wipeBranchesAndRegions } = data || {};

  if (confirmationToken !== "CONFIRM_WIPE_DEMO_DATA") {
    throw new HttpsError(
      "invalid-argument",
      "رمز التأكيد غير صحيح. | Invalid confirmation token.",
    );
  }

  try {
    const ops: BatchOp[] = [];

    // 1. Delete all responses
    const responsesSnap = await db.collection("responses").get();
    if (!responsesSnap.empty) {
      responsesSnap.docs.forEach((doc) =>
        ops.push({ type: "delete", ref: doc.ref }),
      );
    }

    // 2. Reset records to Pending
    const recordsSnap = await db.collection("records").get();
    if (!recordsSnap.empty) {
      recordsSnap.docs.forEach((doc) => {
        ops.push({
          type: "update",
          ref: doc.ref,
          data: {
            recordStatus: "Pending",
            completionPercent: 0,
            submittedAt: null,
            completedAt: null,
            draftSavedAt: null,
            updatedAt: FieldValue.serverTimestamp(),
          },
        });
      });
    }

    // 3. Reset assignments progress
    const assignmentsSnap = await db.collection("assignments").get();
    if (!assignmentsSnap.empty) {
      assignmentsSnap.docs.forEach((doc) => {
        const total = doc.data().totalRecords || 0;
        ops.push({
          type: "update",
          ref: doc.ref,
          data: {
            completedRecords: 0,
            pendingRecords: total,
            progressPercent: 0,
            completedAt: null,
            updatedAt: FieldValue.serverTimestamp(),
          },
        });
      });
    }

    // 4. Optionally wipe branches and regions if explicitly asked
    if (wipeBranchesAndRegions) {
      const branchesSnap = await db.collection("branches").get();
      if (!branchesSnap.empty) {
        branchesSnap.docs.forEach((doc) =>
          ops.push({ type: "delete", ref: doc.ref }),
        );
      }

      const regionsSnap = await db.collection("regions").get();
      if (!regionsSnap.empty) {
        regionsSnap.docs.forEach((doc) =>
          ops.push({ type: "delete", ref: doc.ref }),
        );
      }
    }

    await commitChunkedBatch(ops);

    await logAuditSafe({
      userId: context.auth.uid,
      userRole: "ADMIN",
      action: "SYSTEM_WIPE_COMPLETED",
      entityType: "SYSTEM",
      entityId: "DEMO_WIPE",
      details: { wipeBranchesAndRegions: !!wipeBranchesAndRegions },
    });

    return {
      success: true,
      messageAr: "تم تفريغ البيانات التجريبية وإعادة تهيئة السجلات بنجاح.",
      messageEn: "Demo data wiped and records reset successfully.",
    };
  } catch (error: any) {
    if (error instanceof HttpsError) throw error;
    console.error("Wipe demo data error:", error);
    throw new HttpsError("internal", "Internal server error.");
  }
});
