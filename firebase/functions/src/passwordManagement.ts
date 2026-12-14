import { db } from "./config/db";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import { logAuditSafe } from "./auditLogger";
import { USER_ROLES } from "./roles";
import { hashPassword, verifyPassword } from "./auth";
import { validatePassword } from "./config/passwordPolicy";
import { assertLoginAllowed } from "./config/loginRateLimit";

/**
 * Cloud Function: changePassword
 *
 * Allows an authenticated user to change their password.
 * Validates current password, enforces minimum length,
 * prevents reuse of immediately previous password, and
 * sets mustChangePassword to false.
 */
export const changePassword = onCallGen2(async (data, context) => {
  // Must be authenticated
  if (!context.auth) {
    throw new HttpsError(
      "unauthenticated",
      "يجب تسجيل الدخول أولاً. | Authentication required.",
    );
  }

  const { currentPassword, newPassword } = data;

  if (!newPassword) {
    throw new HttpsError(
      "invalid-argument",
      "كلمة المرور الجديدة مطلوبة. | New password is required.",
    );
  }

  if (currentPassword === "") {
    throw new HttpsError(
      "invalid-argument",
      "كلمة المرور الحالية مطلوبة. | Current password is required.",
    );
  }

  validatePassword(newPassword, "كلمة المرور | Password");

  const userId = context.auth.uid;

  try {
    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new HttpsError(
        "not-found",
        "المستخدم غير موجود. | User not found.",
      );
    }

    const userData = userDoc.data()!;
    const isForcedChange = userData.mustChangePassword === true;

    // Verify current password only if NOT a forced first-login change
    if (!isForcedChange) {
      if (!currentPassword) {
        throw new HttpsError(
          "invalid-argument",
          "كلمة المرور الحالية مطلوبة. | Current password is required.",
        );
      }

      const isCurrentValid = await verifyPassword(
        currentPassword,
        userData.passwordHash,
      );

      if (!isCurrentValid) {
        await logAuditSafe({
          userId,
          userRole: userData.role,
          action: "PASSWORD_CHANGE_FAILED_WRONG_CURRENT",
          entityType: "AUTH",
          entityId: userId,
        });

        throw new HttpsError(
          "unauthenticated",
          "كلمة المرور الحالية غير صحيحة. | Current password is incorrect.",
        );
      }
    }

    // Prevent reuse of current password
    const isSameAsCurrent = await verifyPassword(
      newPassword,
      userData.passwordHash,
    );

    if (isSameAsCurrent) {
      throw new HttpsError(
        "invalid-argument",
        "لا يمكن استخدام نفس كلمة المرور الحالية. | Cannot reuse current password.",
      );
    }

    // Hash new password
    const newHash = await hashPassword(newPassword);

    // Increment session version to invalidate old sessions
    const newSessionVersion = (userData.sessionVersion || 0) + 1;

    await userRef.update({
      passwordHash: newHash,
      mustChangePassword: false,
      passwordChangedAt: FieldValue.serverTimestamp(),
      sessionVersion: newSessionVersion,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Attempt to update Native Firebase Auth password (if user exists there)
    try {
      await getAuth().updateUser(userId, { password: newPassword });
    } catch (authErr: any) {
      // Ignore if user does not exist in Native Auth (e.g. REP users)
      if (authErr.code !== "auth/user-not-found") {
        console.warn(
          `Failed to update native auth password for ${userId}:`,
          authErr,
        );
      }
    }

    // Update custom claims with new session version
    const customClaims = {
      role: userData.role,
      branchId: userData.branchId || null,
      regionNo: userData.regionNo || null,
      allowedRegionNos: userData.allowedRegionNos || [userData.regionNo],
      sessionVersion: newSessionVersion,
      mustChangePassword: false,
    };
    await getAuth().setCustomUserClaims(userId, customClaims);

    await logAuditSafe({
      userId,
      userRole: userData.role,
      action: "PASSWORD_CHANGED",
      entityType: "AUTH",
      entityId: userId,
    });

    return {
      success: true,
      messageAr: "تم تغيير كلمة المرور بنجاح.",
      messageEn: "Password changed successfully.",
    };
  } catch (error: any) {
    if (error instanceof HttpsError) {
      throw error;
    }
    console.error("Change password error:", error);
    throw new HttpsError(
      "internal",
      "حدث خطأ في الخادم. | Internal server error.",
    );
  }
});

/**
 * Cloud Function: requestPasswordReset
 *
 * Allows a representative to submit a password reset request
 * from the login screen. Admin will review and action it.
 */
export const requestPasswordReset = onCallGen2(async (data, _context) => {
  const { regionNo, notes, mobile } = data || {};

  if (
    typeof regionNo !== "string" ||
    regionNo.trim().length === 0 ||
    regionNo.length > 128
  ) {
    throw new HttpsError(
      "invalid-argument",
      "رقم المنطقة مطلوب. | Region number is required.",
    );
  }
  if (
    notes !== undefined &&
    notes !== null &&
    (typeof notes !== "string" || notes.length > 1000)
  ) {
    throw new HttpsError("invalid-argument", "Invalid reset request notes.");
  }
  if (
    mobile !== undefined &&
    mobile !== null &&
    (typeof mobile !== "string" || mobile.length > 32)
  ) {
    throw new HttpsError("invalid-argument", "Invalid mobile number.");
  }

  const cleanRegionNo = regionNo.trim();
  await assertLoginAllowed(`password-reset:${cleanRegionNo}`);

  try {
    // Find the user (don't reveal if user exists via error message)
    const usersRef = db.collection("users");
    const snapshot = await usersRef
      .where("username", "==", cleanRegionNo)
      .limit(1)
      .get();

    // Always create a request — even if user not found
    // This prevents username enumeration
    const userId = snapshot.empty ? null : snapshot.docs[0].id;

    const resetRef = db.collection("passwordResetRequests").doc();
    await resetRef.set({
      resetRequestId: resetRef.id,
      userId: userId || null,
      regionNo: cleanRegionNo,
      requestNotes: notes ? notes.trim() : null,
      mobile: mobile ? mobile.trim() : null,
      status: "PENDING",
      requestedAt: FieldValue.serverTimestamp(),
      reviewedBy: null,
      reviewedAt: null,
      resetAt: null,
      resetMethod: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (userId) {
      await logAuditSafe({
        userId,
        userRole: "REP",
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "PASSWORD_RESET",
        entityId: resetRef.id,
        details: { regionNo },
      });
    }

    return {
      success: true,
      messageAr:
        "تم إرسال طلب استعادة كلمة المرور. سيقوم المسؤول بمراجعة الطلب.",
      messageEn:
        "Password reset request submitted. Admin will review your request.",
    };
  } catch (error: any) {
    if (error instanceof HttpsError) {
      throw error;
    }
    console.error("Password reset request error:", error);
    throw new HttpsError(
      "internal",
      "حدث خطأ في الخادم. | Internal server error.",
    );
  }
});

/**
 * Cloud Function: adminResetPassword
 *
 * Admin-only function to reset a user's password.
 * Resets to a caller-provided temporary password and sets mustChangePassword = true.
 * Revokes existing refresh tokens.
 */
export const adminResetPassword = onCallGen2(async (data, context) => {
  // Admin-only check
  if (!context.auth || context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية المسؤول مطلوبة. | Admin permission required.",
    );
  }

  const { targetUserId, resetRequestId, temporaryPassword } = data;

  if (!targetUserId) {
    throw new HttpsError(
      "invalid-argument",
      "معرف المستخدم مطلوب. | User ID is required.",
    );
  }

  if (
    typeof temporaryPassword !== "string" ||
    temporaryPassword.length < 12 ||
    temporaryPassword.length > 128
  ) {
    throw new HttpsError(
      "invalid-argument",
      "كلمة المرور المؤقتة مطلوبة ويجب أن تكون 12 حرفاً على الأقل. | A temporary password of at least 12 characters is required.",
    );
  }

  const adminId = context.auth.uid;

  try {
    const userRef = db.collection("users").doc(targetUserId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new HttpsError(
        "not-found",
        "المستخدم غير موجود. | User not found.",
      );
    }

    const userData = userDoc.data()!;

    const newHash = await hashPassword(temporaryPassword);
    const newSessionVersion = (userData.sessionVersion || 0) + 1;

    await userRef.update({
      passwordHash: newHash,
      mustChangePassword: true,
      passwordChangedAt: FieldValue.serverTimestamp(),
      sessionVersion: newSessionVersion,
      failedLoginCount: 0,
      lockedUntil: null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Update Native Firebase Auth password if user exists there
    try {
      await getAuth().updateUser(targetUserId, { password: temporaryPassword });
      await getAuth().revokeRefreshTokens(targetUserId);
    } catch (e: any) {
      if (e.code !== "auth/user-not-found") {
        console.warn(`Could not update native auth for ${targetUserId}:`, e);
      }
    }

    // Update custom claims
    try {
      await getAuth().setCustomUserClaims(targetUserId, {
        role: userData.role,
        branchId: userData.branchId || null,
        regionNo: userData.regionNo || null,
        allowedRegionNos: userData.allowedRegionNos || [userData.regionNo],
        sessionVersion: newSessionVersion,
        mustChangePassword: true,
      });
    } catch (e) {
      console.warn("Could not update claims:", e);
    }

    // If there's a corresponding reset request, mark it as actioned
    if (resetRequestId) {
      const resetRef = db
        .collection("passwordResetRequests")
        .doc(resetRequestId);
      await resetRef.update({
        status: "APPROVED",
        reviewedBy: adminId,
        reviewedAt: FieldValue.serverTimestamp(),
        resetAt: FieldValue.serverTimestamp(),
        resetMethod: "TEMPORARY_PASSWORD",
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    await logAuditSafe({
      userId: adminId,
      userRole: "ADMIN",
      action: "ADMIN_RESET_PASSWORD",
      entityType: "USER",
      entityId: targetUserId,
      details: {
        resetMethod: "TEMPORARY_PASSWORD",
        resetRequestId: resetRequestId || null,
        targetUserRegionNo: userData.regionNo,
      },
    });

    return {
      success: true,
      messageAr: "تم إعادة تعيين كلمة المرور بنجاح.",
      messageEn: "Password reset successfully.",
    };
  } catch (error: any) {
    if (error instanceof HttpsError) {
      throw error;
    }
    console.error("Admin reset password error:", error);
    throw new HttpsError(
      "internal",
      "حدث خطأ في الخادم. | Internal server error.",
    );
  }
});

/**
 * Cloud Function: adminUnlockAccount
 *
 * Admin-only function to unlock a locked user account.
 * Resets failed login count and clears lockout timer.
 */
export const adminUnlockAccount = onCallGen2(async (data, context) => {
  if (!context.auth || context.auth.token.role !== USER_ROLES.ADMIN) {
    throw new HttpsError(
      "permission-denied",
      "صلاحية المسؤول مطلوبة. | Admin permission required.",
    );
  }

  const { targetUserId } = data;

  if (!targetUserId) {
    throw new HttpsError(
      "invalid-argument",
      "معرف المستخدم مطلوب. | User ID is required.",
    );
  }

  try {
    const userRef = db.collection("users").doc(targetUserId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new HttpsError(
        "not-found",
        "المستخدم غير موجود. | User not found.",
      );
    }

    await userRef.update({
      failedLoginCount: 0,
      lockedUntil: null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    await logAuditSafe({
      userId: context.auth.uid,
      userRole: "ADMIN",
      action: "ADMIN_UNLOCK_ACCOUNT",
      entityType: "USER",
      entityId: targetUserId,
    });

    return {
      success: true,
      messageAr: "تم فتح قفل الحساب بنجاح.",
      messageEn: "Account unlocked successfully.",
    };
  } catch (error: any) {
    if (error instanceof HttpsError) {
      throw error;
    }
    console.error("Unlock account error:", error);
    throw new HttpsError(
      "internal",
      "حدث خطأ في الخادم. | Internal server error.",
    );
  }
});
