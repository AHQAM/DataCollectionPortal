import { db as firestoreDb } from "./config/db";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { onCallGen2, HttpsError, CallableContextCompat } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import { BatchOp, commitChunkedBatch } from "./config/batch";

const db = () => firestoreDb;

const checkAdmin = (context: CallableContextCompat) => {
  if (!context.auth || context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية المسؤول مطلوبة. | Admin permission required.",
    );
  }
};

/**
 * createBranch
 */
export const createBranch = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { branchId, branchNameAr, branchNameEn } = data || {};

  if (!branchId || !branchNameAr) {
    throw new HttpsError("invalid-argument", "Missing required branch fields.");
  }

  const cleanId = String(branchId).toUpperCase().trim();
  const branchRef = db().collection("branches").doc(cleanId);
  const existing = await branchRef.get();

  if (existing.exists) {
    throw new HttpsError("already-exists", "Branch ID already exists.");
  }

  const now = FieldValue.serverTimestamp();
  await branchRef.set({
    branchId: cleanId,
    branchNameAr: String(branchNameAr).trim(),
    branchNameEn: String(branchNameEn || branchNameAr).trim(),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "BRANCH_CREATED",
    entityType: "BRANCH",
    entityId: cleanId,
    details: { name: branchNameAr },
  });

  return { success: true, branchId: cleanId };
});

/**
 * updateBranch
 */
export const updateBranch = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { branchId, updates } = data || {};

  if (!branchId || !updates || typeof updates !== "object") {
    throw new HttpsError(
      "invalid-argument",
      "Missing required branch update fields.",
    );
  }

  const branchRef = db().collection("branches").doc(branchId);
  const existing = await branchRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Branch not found.");
  }

  const payload: Record<string, any> = {
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (updates.branchNameAr !== undefined)
    payload.branchNameAr = String(updates.branchNameAr).trim();
  if (updates.branchNameEn !== undefined)
    payload.branchNameEn = String(updates.branchNameEn).trim();
  if (updates.isActive !== undefined)
    payload.isActive = Boolean(updates.isActive);

  await branchRef.update(payload);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "BRANCH_UPDATED",
    entityType: "BRANCH",
    entityId: branchId,
    details: updates,
  });

  return { success: true };
});

/**
 * deleteBranch - Enforces relational integrity
 */
export const deleteBranch = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { branchId } = data || {};

  if (!branchId) {
    throw new HttpsError("invalid-argument", "Branch ID required.");
  }

  const ops: BatchOp[] = [];

  // 1. Hard delete associated regions
  const regionsSnap = await db()
    .collection("regions")
    .where("branchId", "==", branchId)
    .get();

  regionsSnap.docs.forEach((doc) => {
    ops.push({ type: "delete", ref: doc.ref });
  });

  // 2. Hard delete associated users
  const usersSnap = await db()
    .collection("users")
    .where("branchId", "==", branchId)
    .get();

  for (const doc of usersSnap.docs) {
    try {
      await getAuth().deleteUser(doc.id);
    } catch (e) {
      console.error("Failed to delete auth user:", doc.id, e);
    }
    ops.push({ type: "delete", ref: doc.ref });
  }

  // 3. Hard delete associated assignments
  const regionNos = regionsSnap.docs.map((doc) => doc.id);
  if (regionNos.length > 0) {
    // Firestore 'in' query supports up to 30 items.
    // We process in chunks of 30.
    for (let i = 0; i < regionNos.length; i += 30) {
      const chunk = regionNos.slice(i, i + 30);
      const asgSnap = await db()
        .collection("assignments")
        .where("regionNo", "in", chunk)
        .get();
      asgSnap.docs.forEach((doc) => {
        ops.push({ type: "delete", ref: doc.ref });
      });
    }
  }

  // Hard delete branch
  const branchRef = db().collection("branches").doc(branchId);
  ops.push({ type: "delete", ref: branchRef });

  await commitChunkedBatch(ops);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "BRANCH_DELETED",
    entityType: "BRANCH",
    entityId: branchId,
    details: {},
  });

  return { success: true };
});

/**
 * createRegion
 */
export const createRegion = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { regionNo, regionNameAr, regionNameEn, branchId } = data || {};

  if (!regionNo || !regionNameAr || !branchId) {
    throw new HttpsError("invalid-argument", "Missing required region fields.");
  }

  const cleanNo = String(regionNo).trim();
  const regionRef = db().collection("regions").doc(cleanNo);
  const existing = await regionRef.get();

  if (existing.exists) {
    throw new HttpsError("already-exists", "Region number already exists.");
  }

  const now = FieldValue.serverTimestamp();
  await regionRef.set({
    regionId: cleanNo,
    regionNo: cleanNo,
    regionNameAr: String(regionNameAr).trim(),
    regionNameEn: String(regionNameEn || regionNameAr).trim(),
    branchId: String(branchId).trim(),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "REGION_CREATED",
    entityType: "REGION",
    entityId: cleanNo,
    details: { name: regionNameAr, branchId },
  });

  return { success: true, regionNo: cleanNo };
});

/**
 * updateRegion
 */
export const updateRegion = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { regionNo, updates } = data || {};

  if (!regionNo || !updates || typeof updates !== "object") {
    throw new HttpsError(
      "invalid-argument",
      "Missing required region update fields.",
    );
  }

  const regionRef = db().collection("regions").doc(regionNo);
  const existing = await regionRef.get();
  if (!existing.exists) {
    throw new HttpsError("not-found", "Region not found.");
  }

  const payload: Record<string, any> = {
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (updates.regionNameAr !== undefined)
    payload.regionNameAr = String(updates.regionNameAr).trim();
  if (updates.regionNameEn !== undefined)
    payload.regionNameEn = String(updates.regionNameEn).trim();
  if (updates.branchId !== undefined)
    payload.branchId = String(updates.branchId).trim();
  if (updates.isActive !== undefined)
    payload.isActive = Boolean(updates.isActive);

  await regionRef.update(payload);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "REGION_UPDATED",
    entityType: "REGION",
    entityId: regionNo,
    details: updates,
  });

  return { success: true };
});

/**
 * deleteRegion - Enforces relational integrity
 */
export const deleteRegion = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { regionNo } = data || {};

  if (!regionNo) {
    throw new HttpsError("invalid-argument", "Region number required.");
  }

  const ops: BatchOp[] = [];

  // Hard delete users assigned to this region
  const usersSnap = await db()
    .collection("users")
    .where("regionNo", "==", regionNo)
    .get();

  for (const doc of usersSnap.docs) {
    try {
      await getAuth().deleteUser(doc.id);
    } catch (e) {
      console.error("Failed to delete auth user:", doc.id, e);
    }
    ops.push({ type: "delete", ref: doc.ref });
  }

  // Hard delete assignments for this region
  const asgSnap = await db()
    .collection("assignments")
    .where("regionNo", "==", regionNo)
    .get();

  asgSnap.docs.forEach((doc) => {
    ops.push({ type: "delete", ref: doc.ref });
  });

  // Hard delete region
  const regionRef = db().collection("regions").doc(regionNo);
  ops.push({ type: "delete", ref: regionRef });

  await commitChunkedBatch(ops);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "REGION_DELETED",
    entityType: "REGION",
    entityId: regionNo,
    details: {},
  });

  return { success: true };
});

/**
 * importBranchesAndRegions
 */
export const importBranchesAndRegions = onCallGen2(async (data, context) => {
  checkAdmin(context);
  const { branches = [], regions = [] } = data || {};

  if (!Array.isArray(branches) || !Array.isArray(regions)) {
    throw new HttpsError("invalid-argument", "Invalid payload arrays.");
  }

  const ops: BatchOp[] = [];
  const now = FieldValue.serverTimestamp();

  for (const b of branches) {
    if (!b.branchId) continue;
    const ref = db()
      .collection("branches")
      .doc(String(b.branchId).toUpperCase().trim());
    ops.push({
      type: "set",
      ref,
      data: {
        branchId: String(b.branchId).toUpperCase().trim(),
        branchNameAr: String(b.branchNameAr || "").trim(),
        branchNameEn: String(b.branchNameEn || b.branchNameAr || "").trim(),
        isActive: b.isActive !== false,
        createdAt: now,
        updatedAt: now,
      },
      options: { merge: true },
    });
  }

  for (const r of regions) {
    if (!r.regionNo) continue;
    const ref = db().collection("regions").doc(String(r.regionNo).trim());
    ops.push({
      type: "set",
      ref,
      data: {
        regionId: String(r.regionNo).trim(),
        regionNo: String(r.regionNo).trim(),
        regionNameAr: String(r.regionNameAr || "").trim(),
        regionNameEn: String(r.regionNameEn || r.regionNameAr || "").trim(),
        branchId: String(r.branchId || "").trim(),
        isActive: r.isActive !== false,
        createdAt: now,
        updatedAt: now,
      },
      options: { merge: true },
    });
  }

  await commitChunkedBatch(ops);

  await logAuditSafe({
    userId: context.auth!.uid,
    userRole: "ADMIN",
    action: "BRANCHES_REGIONS_IMPORTED",
    entityType: "SYSTEM",
    entityId: "IMPORT",
    details: { branchesCount: branches.length, regionsCount: regions.length },
  });

  return {
    success: true,
    branchesCount: branches.length,
    regionsCount: regions.length,
  };
});
