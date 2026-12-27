import { FieldValue } from "firebase-admin/firestore";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import {
  sanitizeApprovalSteps,
  sanitizeProcedureFields,
  sanitizeVisibility,
} from "./config/workflowResolver";

const MAX_CODE_LEN = 48;
const MAX_TITLE_LEN = 160;
const MAX_DESC_LEN = 1000;

function checkProcedureManager(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }
  const token = context.auth.token;
  if (token.role !== USER_ROLES.ADMIN && token.canManageProcedures !== true) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إدارة كتالوج الإجراءات مطلوبة. | Procedure management permission required.",
    );
  }
}

function normalizeProcedureCode(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new HttpsError("invalid-argument", "Procedure code is required.");
  }
  const clean = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "_");
  if (!clean || clean.length > MAX_CODE_LEN) {
    throw new HttpsError(
      "invalid-argument",
      `Procedure code must be 1-${MAX_CODE_LEN} characters.`,
    );
  }
  return clean;
}

/**
 * saveProcedure — creates or updates a configurable company procedure (form schema + approval chain).
 */
export const saveProcedure = onCallGen2(async (data, context) => {
  checkProcedureManager(context);

  const {
    procedureId,
    code,
    departmentId,
    category,
    titleAr,
    titleEn,
    descriptionAr,
    descriptionEn,
    fields,
    approvalSteps,
    visibility,
  } = data || {};

  if (typeof titleAr !== "string" || !titleAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "عنوان الإجراء بالعربية مطلوب. | Arabic procedure title is required.",
    );
  }

  const cleanFields = sanitizeProcedureFields(fields ?? []);
  const cleanSteps = sanitizeApprovalSteps(approvalSteps ?? []);
  const cleanVisibility = sanitizeVisibility(visibility);
  const cleanDeptId =
    typeof departmentId === "string" && departmentId.trim()
      ? departmentId.trim().slice(0, 64)
      : null;

  if (cleanDeptId) {
    const deptDoc = await db.collection("departments").doc(cleanDeptId).get();
    if (!deptDoc.exists) {
      throw new HttpsError("not-found", "Department not found.");
    }
  }

  const now = FieldValue.serverTimestamp();
  const isUpdate =
    typeof procedureId === "string" && procedureId.trim().length > 0;

  if (isUpdate) {
    const ref = db.collection("procedures").doc(procedureId.trim());
    const existing = await ref.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "Procedure not found.");
    }
    const prev = existing.data()!;
    const nextVersion =
      (typeof prev.schemaVersion === "number" ? prev.schemaVersion : 1) + 1;

    await ref.update({
      departmentId: cleanDeptId,
      category:
        typeof category === "string" && category.trim()
          ? category.trim().slice(0, 80)
          : prev.category || "General",
      titleAr: titleAr.trim().slice(0, MAX_TITLE_LEN),
      titleEn:
        typeof titleEn === "string" && titleEn.trim()
          ? titleEn.trim().slice(0, MAX_TITLE_LEN)
          : titleAr.trim().slice(0, MAX_TITLE_LEN),
      descriptionAr:
        typeof descriptionAr === "string"
          ? descriptionAr.trim().slice(0, MAX_DESC_LEN)
          : "",
      descriptionEn:
        typeof descriptionEn === "string"
          ? descriptionEn.trim().slice(0, MAX_DESC_LEN)
          : "",
      fields: cleanFields,
      approvalSteps: cleanSteps,
      visibility: cleanVisibility,
      schemaVersion: nextVersion,
      updatedAt: now,
    });

    await logAuditSafe({
      userId: context.auth!.uid,
      userRole: context.auth!.token.role || "ADMIN",
      action: "PROCEDURE_UPDATED",
      entityType: "PROCEDURE",
      entityId: ref.id,
      details: {
        schemaVersion: nextVersion,
        fieldsCount: cleanFields.length,
        stepsCount: cleanSteps.length,
      },
    });

    return { success: true, procedureId: ref.id, schemaVersion: nextVersion };
  }

  const cleanCode = normalizeProcedureCode(code);
  const newId = cleanCode;
  const ref = db.collection("procedures").doc(newId);
  const dup = await ref.get();
  if (dup.exists) {
    throw new HttpsError(
      "already-exists",
      "رمز الإجراء مستخدم بالفعل. | Procedure code already exists.",
    );
  }

  await ref.set({
    procedureId: newId,
    code: cleanCode,
    departmentId: cleanDeptId,
    category:
      typeof category === "string" && category.trim()
        ? category.trim().slice(0, 80)
        : "General",
    titleAr: titleAr.trim().slice(0, MAX_TITLE_LEN),
    titleEn:
      typeof titleEn === "string" && titleEn.trim()
        ? titleEn.trim().slice(0, MAX_TITLE_LEN)
        : titleAr.trim().slice(0, MAX_TITLE_LEN),
    descriptionAr:
      typeof descriptionAr === "string"
        ? descriptionAr.trim().slice(0, MAX_DESC_LEN)
        : "",
    descriptionEn:
      typeof descriptionEn === "string"
        ? descriptionEn.trim().slice(0, MAX_DESC_LEN)
        : "",
    status: "Draft",
    schemaVersion: 1,
    fields: cleanFields,
    approvalSteps: cleanSteps,
    visibility: cleanVisibility,
    createdBy: context.auth!.uid,
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "PROCEDURE_CREATED",
    entityType: "PROCEDURE",
    entityId: newId,
    details: {
      code: cleanCode,
      fieldsCount: cleanFields.length,
      stepsCount: cleanSteps.length,
    },
  });

  return { success: true, procedureId: newId, schemaVersion: 1 };
});

/**
 * publishProcedure — validates procedure has fields and makes it available in the catalog.
 */
export const publishProcedure = onCallGen2(async (data, context) => {
  checkProcedureManager(context);
  const { procedureId } = data || {};
  if (typeof procedureId !== "string" || !procedureId.trim()) {
    throw new HttpsError("invalid-argument", "procedureId is required.");
  }

  const ref = db.collection("procedures").doc(procedureId.trim());
  const docSnap = await ref.get();
  if (!docSnap.exists) {
    throw new HttpsError("not-found", "Procedure not found.");
  }

  const proc = docSnap.data()!;
  if (!Array.isArray(proc.fields) || proc.fields.length === 0) {
    throw new HttpsError(
      "failed-precondition",
      "أضف حقلاً واحداً على الأقل قبل النشر. | Add at least one form field before publishing.",
    );
  }

  await ref.update({
    status: "Published",
    publishedAt: new Date().toISOString(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "PROCEDURE_PUBLISHED",
    entityType: "PROCEDURE",
    entityId: ref.id,
  });

  return { success: true };
});

/**
 * archiveProcedure — archives a procedure without affecting historical submissions.
 */
export const archiveProcedure = onCallGen2(async (data, context) => {
  checkProcedureManager(context);
  const { procedureId } = data || {};
  if (typeof procedureId !== "string" || !procedureId.trim()) {
    throw new HttpsError("invalid-argument", "procedureId is required.");
  }

  const ref = db.collection("procedures").doc(procedureId.trim());
  const docSnap = await ref.get();
  if (!docSnap.exists) {
    throw new HttpsError("not-found", "Procedure not found.");
  }

  await ref.update({
    status: "Archived",
    updatedAt: FieldValue.serverTimestamp(),
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "PROCEDURE_ARCHIVED",
    entityType: "PROCEDURE",
    entityId: ref.id,
  });

  return { success: true };
});

/**
 * deleteProcedure — deletes a procedure only if no workflow instances reference it.
 */
export const deleteProcedure = onCallGen2(async (data, context) => {
  checkProcedureManager(context);
  const { procedureId } = data || {};
  if (typeof procedureId !== "string" || !procedureId.trim()) {
    throw new HttpsError("invalid-argument", "procedureId is required.");
  }

  const ref = db.collection("procedures").doc(procedureId.trim());
  const docSnap = await ref.get();
  if (!docSnap.exists) {
    throw new HttpsError("not-found", "Procedure not found.");
  }

  const usageSnap = await db
    .collection("workflowInstances")
    .where("procedureId", "==", ref.id)
    .limit(1)
    .get();
  if (!usageSnap.empty) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف إجراء مرتبط بطلبات سابقة؛ استخدم الأرشفة بدلاً من ذلك. | Cannot delete a procedure with existing submissions; archive it instead.",
    );
  }

  await ref.delete();

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "PROCEDURE_DELETED",
    entityType: "PROCEDURE",
    entityId: ref.id,
  });

  return { success: true };
});
