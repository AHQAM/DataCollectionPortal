import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "./config/db";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import {
  buildCompactOrgClaims,
  isValidRoleScope,
  sanitizeCustomRoleIds,
  sanitizeRolePermissions,
  wouldCreateHierarchyCycle,
} from "./config/orgClaims";

const MAX_CODE_LEN = 48;
const MAX_NAME_LEN = 120;
const MAX_DESC_LEN = 500;

function checkOrgAdmin(context: CallableContextCompat) {
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }
  const token = context.auth.token;
  if (token.role !== USER_ROLES.ADMIN && token.canManageOrg !== true) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية إدارة الهيكل التنظيمي مطلوبة. | Organization admin permission required.",
    );
  }
}

function normalizeCode(raw: unknown, fieldName: string): string {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new HttpsError("invalid-argument", `${fieldName} is required.`);
  }
  const clean = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "_");
  if (!clean || clean.length > MAX_CODE_LEN) {
    throw new HttpsError(
      "invalid-argument",
      `${fieldName} must be 1-${MAX_CODE_LEN} characters (A-Z, 0-9, _, -).`,
    );
  }
  return clean;
}

function normalizeOptionalString(raw: unknown, maxLen: number): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

/**
 * createDepartment — creates a configurable department (optionally nested under a parent department).
 */
export const createDepartment = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const {
    code,
    nameAr,
    nameEn,
    descriptionAr,
    descriptionEn,
    parentDepartmentId,
    headUserId,
    sortOrder,
  } = data || {};

  const cleanCode = normalizeCode(code, "Department code");
  if (typeof nameAr !== "string" || !nameAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "اسم القسم بالعربية مطلوب. | Department Arabic name is required.",
    );
  }
  if (nameAr.trim().length > MAX_NAME_LEN) {
    throw new HttpsError("invalid-argument", "Department name is too long.");
  }

  const departmentId = cleanCode;
  const deptRef = db.collection("departments").doc(departmentId);
  const existing = await deptRef.get();
  if (existing.exists) {
    throw new HttpsError(
      "already-exists",
      "رمز القسم موجود بالفعل. | Department code already exists.",
    );
  }

  const cleanParentId = normalizeOptionalString(
    parentDepartmentId,
    MAX_CODE_LEN,
  );
  if (cleanParentId) {
    if (cleanParentId === departmentId) {
      throw new HttpsError(
        "invalid-argument",
        "لا يمكن ربط القسم بنفسه. | A department cannot be its own parent.",
      );
    }
    const parentDoc = await db
      .collection("departments")
      .doc(cleanParentId)
      .get();
    if (!parentDoc.exists) {
      throw new HttpsError(
        "not-found",
        "القسم الأب غير موجود. | Parent department not found.",
      );
    }
  }

  const cleanHeadId = normalizeOptionalString(headUserId, 128);
  if (cleanHeadId) {
    const headDoc = await db.collection("users").doc(cleanHeadId).get();
    if (!headDoc.exists) {
      throw new HttpsError(
        "not-found",
        "مدير القسم المحدد غير موجود. | Department head user not found.",
      );
    }
  }

  const now = FieldValue.serverTimestamp();
  await deptRef.set({
    departmentId,
    code: cleanCode,
    nameAr: nameAr.trim(),
    nameEn:
      typeof nameEn === "string" && nameEn.trim()
        ? nameEn.trim().slice(0, MAX_NAME_LEN)
        : nameAr.trim(),
    descriptionAr: normalizeOptionalString(descriptionAr, MAX_DESC_LEN) || "",
    descriptionEn: normalizeOptionalString(descriptionEn, MAX_DESC_LEN) || "",
    parentDepartmentId: cleanParentId,
    headUserId: cleanHeadId,
    sortOrder:
      typeof sortOrder === "number" && Number.isFinite(sortOrder)
        ? sortOrder
        : 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "DEPARTMENT_CREATED",
    entityType: "DEPARTMENT",
    entityId: departmentId,
    details: {
      code: cleanCode,
      nameAr: nameAr.trim(),
      parentDepartmentId: cleanParentId,
    },
  });

  return { success: true, departmentId };
});

/**
 * updateDepartment — updates department metadata, head, active status, or parent (with cycle protection).
 */
export const updateDepartment = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const { departmentId, updates } = data || {};

  if (
    typeof departmentId !== "string" ||
    !departmentId.trim() ||
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Missing departmentId or updates.",
    );
  }

  const deptRef = db.collection("departments").doc(departmentId);
  const existing = await deptRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Department not found.");
  }

  const payload: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (updates.nameAr !== undefined) {
    if (typeof updates.nameAr !== "string" || !updates.nameAr.trim()) {
      throw new HttpsError("invalid-argument", "Invalid Arabic name.");
    }
    payload.nameAr = updates.nameAr.trim().slice(0, MAX_NAME_LEN);
  }
  if (updates.nameEn !== undefined) {
    payload.nameEn = String(updates.nameEn || "")
      .trim()
      .slice(0, MAX_NAME_LEN);
  }
  if (updates.descriptionAr !== undefined) {
    payload.descriptionAr =
      normalizeOptionalString(updates.descriptionAr, MAX_DESC_LEN) || "";
  }
  if (updates.descriptionEn !== undefined) {
    payload.descriptionEn =
      normalizeOptionalString(updates.descriptionEn, MAX_DESC_LEN) || "";
  }
  if (
    updates.sortOrder !== undefined &&
    typeof updates.sortOrder === "number"
  ) {
    payload.sortOrder = updates.sortOrder;
  }
  if (updates.isActive !== undefined) {
    payload.isActive = Boolean(updates.isActive);
  }

  if (updates.parentDepartmentId !== undefined) {
    const cleanParentId = normalizeOptionalString(
      updates.parentDepartmentId,
      MAX_CODE_LEN,
    );
    if (cleanParentId) {
      const parentDoc = await db
        .collection("departments")
        .doc(cleanParentId)
        .get();
      if (!parentDoc.exists) {
        throw new HttpsError(
          "not-found",
          "القسم الأب غير موجود. | Parent department not found.",
        );
      }
      const isCycle = await wouldCreateHierarchyCycle(
        "departments",
        "parentDepartmentId",
        departmentId,
        cleanParentId,
      );
      if (isCycle) {
        throw new HttpsError(
          "failed-precondition",
          "لا يمكن إنشاء حلقة دائرية في الهيكل التنظيمي. | Circular department hierarchy detected.",
        );
      }
    }
    payload.parentDepartmentId = cleanParentId;
  }

  if (updates.headUserId !== undefined) {
    const cleanHeadId = normalizeOptionalString(updates.headUserId, 128);
    if (cleanHeadId) {
      const headDoc = await db.collection("users").doc(cleanHeadId).get();
      if (!headDoc.exists) {
        throw new HttpsError(
          "not-found",
          "مدير القسم المحدد غير موجود. | Department head user not found.",
        );
      }
    }
    payload.headUserId = cleanHeadId;
  }

  await deptRef.update(payload);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "DEPARTMENT_UPDATED",
    entityType: "DEPARTMENT",
    entityId: departmentId,
    details: { updatedFields: Object.keys(payload) },
  });

  return { success: true };
});

/**
 * deleteDepartment — deletes a department only if no child departments or users reference it.
 */
export const deleteDepartment = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const { departmentId } = data || {};

  if (typeof departmentId !== "string" || !departmentId.trim()) {
    throw new HttpsError("invalid-argument", "departmentId is required.");
  }

  const deptRef = db.collection("departments").doc(departmentId);
  const existing = await deptRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Department not found.");
  }

  const childSnap = await db
    .collection("departments")
    .where("parentDepartmentId", "==", departmentId)
    .limit(1)
    .get();
  if (!childSnap.empty) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف قسم يحتوي على أقسام فرعية. | Cannot delete a department that has sub-departments.",
    );
  }

  const usersSnap = await db
    .collection("users")
    .where("departmentId", "==", departmentId)
    .limit(1)
    .get();
  if (!usersSnap.empty) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف قسم مرتبط بموظفين. أعد توزيعهم أولاً. | Cannot delete a department with assigned employees. Reassign them first.",
    );
  }

  const proceduresSnap = await db
    .collection("procedures")
    .where("departmentId", "==", departmentId)
    .limit(1)
    .get();
  if (!proceduresSnap.empty) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف قسم مرتبط بإجراءات داخلية. انقلها أو احذفها أولاً. | Cannot delete a department linked to procedures. Reassign or remove them first.",
    );
  }

  await deptRef.delete();

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "DEPARTMENT_DELETED",
    entityType: "DEPARTMENT",
    entityId: departmentId,
  });

  return { success: true };
});

/**
 * createRole — creates a configurable custom role with granular permissions and data scope.
 */
export const createRole = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const {
    code,
    nameAr,
    nameEn,
    descriptionAr,
    descriptionEn,
    scope,
    permissions,
  } = data || {};

  const cleanCode = normalizeCode(code, "Role code");
  if (typeof nameAr !== "string" || !nameAr.trim()) {
    throw new HttpsError(
      "invalid-argument",
      "اسم الدور بالعربية مطلوب. | Role Arabic name is required.",
    );
  }
  const cleanScope = scope ?? "DEPARTMENT";
  if (!isValidRoleScope(cleanScope)) {
    throw new HttpsError(
      "invalid-argument",
      "Invalid role scope. Must be OWN, TEAM, DEPARTMENT, BRANCH, or ALL.",
    );
  }

  const roleId = cleanCode;
  const roleRef = db.collection("roles").doc(roleId);
  const existing = await roleRef.get();
  if (existing.exists) {
    throw new HttpsError(
      "already-exists",
      "رمز الدور موجود بالفعل. | Role code already exists.",
    );
  }

  const sanitizedPermissions = sanitizeRolePermissions(permissions);
  const now = FieldValue.serverTimestamp();
  await roleRef.set({
    roleId,
    code: cleanCode,
    nameAr: nameAr.trim().slice(0, MAX_NAME_LEN),
    nameEn:
      typeof nameEn === "string" && nameEn.trim()
        ? nameEn.trim().slice(0, MAX_NAME_LEN)
        : nameAr.trim().slice(0, MAX_NAME_LEN),
    descriptionAr: normalizeOptionalString(descriptionAr, MAX_DESC_LEN) || "",
    descriptionEn: normalizeOptionalString(descriptionEn, MAX_DESC_LEN) || "",
    scope: cleanScope,
    permissions: sanitizedPermissions,
    isSystem: false,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "ROLE_CREATED",
    entityType: "ROLE",
    entityId: roleId,
    details: { code: cleanCode, scope: cleanScope },
  });

  return { success: true, roleId };
});

/**
 * updateRole — updates a configurable custom role's name, scope, permissions, or active status.
 */
export const updateRole = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const { roleId, updates } = data || {};

  if (
    typeof roleId !== "string" ||
    !roleId.trim() ||
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    throw new HttpsError("invalid-argument", "Missing roleId or updates.");
  }

  const roleRef = db.collection("roles").doc(roleId);
  const existing = await roleRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Role not found.");
  }

  const existingData = existing.data()!;
  const payload: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (updates.nameAr !== undefined) {
    if (typeof updates.nameAr !== "string" || !updates.nameAr.trim()) {
      throw new HttpsError("invalid-argument", "Invalid Arabic role name.");
    }
    payload.nameAr = updates.nameAr.trim().slice(0, MAX_NAME_LEN);
  }
  if (updates.nameEn !== undefined) {
    payload.nameEn = String(updates.nameEn || "")
      .trim()
      .slice(0, MAX_NAME_LEN);
  }
  if (updates.descriptionAr !== undefined) {
    payload.descriptionAr =
      normalizeOptionalString(updates.descriptionAr, MAX_DESC_LEN) || "";
  }
  if (updates.descriptionEn !== undefined) {
    payload.descriptionEn =
      normalizeOptionalString(updates.descriptionEn, MAX_DESC_LEN) || "";
  }
  if (updates.scope !== undefined) {
    if (!isValidRoleScope(updates.scope)) {
      throw new HttpsError("invalid-argument", "Invalid role scope.");
    }
    payload.scope = updates.scope;
  }
  if (updates.permissions !== undefined) {
    const existingPerms = sanitizeRolePermissions(existingData.permissions);
    payload.permissions = sanitizeRolePermissions(
      updates.permissions,
      existingPerms,
    );
  }
  if (updates.isActive !== undefined) {
    payload.isActive = Boolean(updates.isActive);
  }

  await roleRef.update(payload);

  // Propagate updated permission/active changes to Firebase Auth custom claims of assigned users
  if (updates.permissions !== undefined || updates.isActive !== undefined) {
    try {
      const affectedUsersSnap = await db
        .collection("users")
        .where("customRoleIds", "array-contains", roleId)
        .limit(200)
        .get();
      await Promise.allSettled(
        affectedUsersSnap.docs.map(async (uDoc) => {
          const uData = uDoc.data() as Record<string, unknown>;
          const orgClaims = await buildCompactOrgClaims({
            role: typeof uData.role === "string" ? uData.role : undefined,
            departmentId:
              typeof uData.departmentId === "string"
                ? uData.departmentId
                : null,
            customRoleIds: uData.customRoleIds,
          });
          await getAuth().setCustomUserClaims(uDoc.id, {
            role: uData.role,
            branchId: uData.branchId || null,
            allowedRegionNos: uData.allowedRegionNos || [uData.regionNo],
            sessionVersion: uData.sessionVersion || 1,
            mustChangePassword: uData.mustChangePassword || false,
            ...orgClaims,
          });
        }),
      );
    } catch (syncErr) {
      console.warn(
        "Could not refresh custom claims after role update:",
        roleId,
        syncErr,
      );
    }
  }

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "ROLE_UPDATED",
    entityType: "ROLE",
    entityId: roleId,
    details: { updatedFields: Object.keys(payload) },
  });

  return { success: true };
});

/**
 * deleteRole — deletes a non-system custom role if no user currently references it.
 */
export const deleteRole = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const { roleId } = data || {};

  if (typeof roleId !== "string" || !roleId.trim()) {
    throw new HttpsError("invalid-argument", "roleId is required.");
  }

  const roleRef = db.collection("roles").doc(roleId);
  const existing = await roleRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Role not found.");
  }
  if (existing.data()?.isSystem === true) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف دور نظامي أساسي. | System roles cannot be deleted.",
    );
  }

  const assignedUsers = await db
    .collection("users")
    .where("customRoleIds", "array-contains", roleId)
    .limit(1)
    .get();
  if (!assignedUsers.empty) {
    throw new HttpsError(
      "failed-precondition",
      "لا يمكن حذف دور مسند لموظفين. أزل الدور منهم أولاً. | Cannot delete a role assigned to employees. Unassign it first.",
    );
  }

  await roleRef.delete();

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "ROLE_DELETED",
    entityType: "ROLE",
    entityId: roleId,
  });

  return { success: true };
});

/**
 * updateUserOrgAssignment — configures an employee's department, direct manager
 * (with cycle protection), job title, and custom roles, and syncs compact Auth claims.
 */
export const updateUserOrgAssignment = onCallGen2(async (data, context) => {
  checkOrgAdmin(context);
  const {
    targetUserId,
    departmentId,
    managerId,
    jobTitleAr,
    jobTitleEn,
    customRoleIds,
  } = data || {};

  if (typeof targetUserId !== "string" || !targetUserId.trim()) {
    throw new HttpsError("invalid-argument", "targetUserId is required.");
  }

  const userRef = db.collection("users").doc(targetUserId);
  const userDoc = await userRef.get();
  if (!userDoc.exists) {
    throw new HttpsError("not-found", "User not found.");
  }

  const updates: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (departmentId !== undefined) {
    const cleanDeptId = normalizeOptionalString(departmentId, MAX_CODE_LEN);
    if (cleanDeptId) {
      const deptDoc = await db.collection("departments").doc(cleanDeptId).get();
      if (!deptDoc.exists) {
        throw new HttpsError("not-found", "Department not found.");
      }
    }
    updates.departmentId = cleanDeptId;
  }

  if (managerId !== undefined) {
    const cleanManagerId = normalizeOptionalString(managerId, 128);
    if (cleanManagerId) {
      const mgrDoc = await db.collection("users").doc(cleanManagerId).get();
      if (!mgrDoc.exists) {
        throw new HttpsError(
          "not-found",
          "المدير المباشر غير موجود. | Direct manager not found.",
        );
      }
      const isCycle = await wouldCreateHierarchyCycle(
        "users",
        "managerId",
        targetUserId,
        cleanManagerId,
      );
      if (isCycle) {
        throw new HttpsError(
          "failed-precondition",
          "لا يمكن إنشاء حلقة دائرية في التسلسل الإداري. | Circular reporting hierarchy detected.",
        );
      }
    }
    updates.managerId = cleanManagerId;
  }

  if (jobTitleAr !== undefined) {
    updates.jobTitleAr = normalizeOptionalString(jobTitleAr, MAX_NAME_LEN);
  }
  if (jobTitleEn !== undefined) {
    updates.jobTitleEn = normalizeOptionalString(jobTitleEn, MAX_NAME_LEN);
  }

  if (customRoleIds !== undefined) {
    const cleanRoleIds = sanitizeCustomRoleIds(customRoleIds);
    for (const rId of cleanRoleIds) {
      const rDoc = await db.collection("roles").doc(rId).get();
      if (!rDoc.exists) {
        throw new HttpsError("not-found", `Role '${rId}' does not exist.`);
      }
    }
    updates.customRoleIds = cleanRoleIds;
  }

  await userRef.update(updates);

  const updatedData = { ...(userDoc.data() || {}), ...updates } as Record<
    string,
    unknown
  >;
  const orgClaims = await buildCompactOrgClaims({
    role: typeof updatedData.role === "string" ? updatedData.role : undefined,
    departmentId:
      typeof updatedData.departmentId === "string"
        ? updatedData.departmentId
        : null,
    customRoleIds: updatedData.customRoleIds,
  });

  try {
    await getAuth().setCustomUserClaims(targetUserId, {
      role: updatedData.role,
      branchId: updatedData.branchId || null,
      allowedRegionNos: updatedData.allowedRegionNos || [updatedData.regionNo],
      sessionVersion: updatedData.sessionVersion || 1,
      mustChangePassword: updatedData.mustChangePassword || false,
      ...orgClaims,
    });
  } catch (e) {
    console.warn("Could not sync org custom claims for user:", targetUserId, e);
  }

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: context.auth!.token.role || "ADMIN",
    action: "USER_ORG_ASSIGNMENT_UPDATED",
    entityType: "USER",
    entityId: targetUserId,
    details: {
      departmentId: updatedData.departmentId ?? null,
      managerId: updatedData.managerId ?? null,
      customRoleIds: updatedData.customRoleIds ?? [],
    },
  });

  return { success: true };
});
