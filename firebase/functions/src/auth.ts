import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { onCallGen2, HttpsError } from "./config/gen2";
import { db } from "./config/db";
import * as bcrypt from "bcrypt";
import { logAuditSafe } from "./auditLogger";
import {
  assertLoginAllowed,
  clearLoginRateLimit,
} from "./config/loginRateLimit";
import {
  buildCompactOrgClaims,
  sanitizeCustomRoleIds,
} from "./config/orgClaims";

const BCRYPT_SALT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Cloud Function: authenticateWithRegionPassword
 *
 * Authenticates a Sales Representative using Region Number and Password.
 * Returns a Firebase Custom Auth Token on success.
 *
 * SECURITY:
 * - Password is verified via bcrypt against stored hash
 * - Device binding is enforced
 * - Account lockout after MAX_FAILED_ATTEMPTS consecutive failures
 * - Custom claims include role, allowedRegionNos, branchId, sessionVersion
 * - All login attempts are audit logged
 */
export const authenticateWithRegionPassword = onCallGen2(
  async (data, _context) => {
    const {
      regionNo,
      password,
      installationDeviceId,
      platform,
      appVersion,
      fcmToken,
    } = data;

    // Input validation
    if (!regionNo || !password || !installationDeviceId) {
      throw new HttpsError("invalid-argument", "Missing required fields.");
    }

    if (
      typeof regionNo !== "string" ||
      typeof password !== "string" ||
      typeof installationDeviceId !== "string"
    ) {
      throw new HttpsError("invalid-argument", "Invalid input types.");
    }
    if (
      regionNo.trim().length === 0 ||
      regionNo.length > 128 ||
      installationDeviceId.length > 256
    ) {
      throw new HttpsError("invalid-argument", "Invalid login fields.");
    }

    // Basic rate limiting: reject very rapid requests
    // In production, use Firebase App Check + Cloud Armor / API Gateway
    if (password.length > 128) {
      throw new HttpsError(
        "invalid-argument",
        "Password exceeds maximum length.",
      );
    }

    try {
      // 1. Find user by username, email, regionNo, userNo, etc.
      const rawInput = String(regionNo).trim();
      const inputLower = rawInput.toLowerCase();
      await assertLoginAllowed(rawInput);
      const usersRef = db.collection("users");

      let userDoc: FirebaseFirestore.DocumentSnapshot | null = null;

      // 1a. Try exact username
      let snapshot = await usersRef
        .where("username", "==", rawInput)
        .limit(1)
        .get();
      if (!snapshot.empty) userDoc = snapshot.docs[0];

      // 1b. Try lowercase username
      if (!userDoc && rawInput !== inputLower) {
        snapshot = await usersRef
          .where("username", "==", inputLower)
          .limit(1)
          .get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];
      }

      // 1c. Try exact email
      if (!userDoc) {
        snapshot = await usersRef.where("email", "==", rawInput).limit(1).get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];
      }

      // 1d. Try lowercase email
      if (!userDoc && rawInput !== inputLower) {
        snapshot = await usersRef
          .where("email", "==", inputLower)
          .limit(1)
          .get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];
      }

      // 1e. If email provided (e.g. sales@alnaqeeb.com.sa), try prefix as username
      if (!userDoc && rawInput.includes("@")) {
        const prefix = rawInput.split("@")[0].trim();
        snapshot = await usersRef
          .where("username", "==", prefix)
          .limit(1)
          .get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];

        if (!userDoc) {
          snapshot = await usersRef
            .where("username", "==", prefix.toUpperCase())
            .limit(1)
            .get();
          if (!snapshot.empty) userDoc = snapshot.docs[0];
        }
      }

      // 1f. Try regionNo
      if (!userDoc) {
        snapshot = await usersRef
          .where("regionNo", "==", rawInput)
          .limit(1)
          .get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];
      }

      // 1g. Try userNo
      if (!userDoc) {
        snapshot = await usersRef
          .where("userNo", "==", rawInput)
          .limit(1)
          .get();
        if (!snapshot.empty) userDoc = snapshot.docs[0];
      }

      if (!userDoc || !userDoc.exists) {
        // Don't reveal whether user exists — generic message
        await logAuditSafe({
          userId: "UNKNOWN",
          userRole: "UNKNOWN",
          action: "LOGIN_FAILED_USER_NOT_FOUND",
          entityType: "AUTH",
          entityId: String(regionNo),
          details: { regionNo, platform },
        });
        throw new HttpsError(
          "unauthenticated",
          "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
        );
      }

      const userData = userDoc.data()!;
      const userId = userDoc.id;

      if (userData.lockedUntil) {
        const lockDate = userData.lockedUntil.toDate
          ? userData.lockedUntil.toDate()
          : new Date(userData.lockedUntil);

        if (lockDate > new Date()) {
          throw new HttpsError(
            "unauthenticated",
            "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
          );
        }
      }

      if (!["REP", "SUPERVISOR", "ADMIN"].includes(userData.role)) {
        throw new HttpsError(
          "unauthenticated",
          "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
        );
      }

      // 2. Check if account is active
      if (userData.isActive === false) {
        await logAuditSafe({
          userId,
          userRole: userData.role,
          action: "LOGIN_FAILED_ACCOUNT_INACTIVE",
          entityType: "AUTH",
          entityId: userId,
        });

        throw new HttpsError(
          "unauthenticated",
          "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
        );
      }

      // 3. Password Verification & Self-Healing
      const passwordHash = userData.passwordHash;
      let isPasswordValid = false;

      if (passwordHash) {
        try {
          isPasswordValid = await bcrypt.compare(password, passwordHash);
        } catch {
          isPasswordValid = false;
        }
      }

      // Clear the failed-attempt counter only after a valid password and a
      // lockout check has already passed.
      if (isPasswordValid) {
        if (
          userData.lockedUntil ||
          (userData.failedLoginCount && userData.failedLoginCount > 0)
        ) {
          await userDoc.ref.update({
            lockedUntil: null,
            failedLoginCount: 0,
          });
          userData.lockedUntil = null;
          userData.failedLoginCount = 0;
        }
      } else {
        // If password is NOT valid, check if already locked
        if (userData.lockedUntil) {
          const lockDate = userData.lockedUntil.toDate
            ? userData.lockedUntil.toDate()
            : new Date(userData.lockedUntil);

          if (lockDate > new Date()) {
            const remainingMinutes = Math.ceil(
              (lockDate.getTime() - Date.now()) / 60000,
            );

            await logAuditSafe({
              userId,
              userRole: userData.role,
              action: "LOGIN_FAILED_ACCOUNT_LOCKED",
              entityType: "AUTH",
              entityId: userId,
              details: { remainingMinutes },
            });

            throw new HttpsError(
              "unauthenticated",
              "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
            );
          }
        }

        // Increment failed login count
        const failedCount = (userData.failedLoginCount || 0) + 1;
        const updates: Record<string, any> = {
          failedLoginCount: failedCount,
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (failedCount >= MAX_FAILED_ATTEMPTS) {
          const lockTime = new Date();
          lockTime.setMinutes(lockTime.getMinutes() + LOCKOUT_MINUTES);
          updates.lockedUntil = Timestamp.fromDate(lockTime);

          await logAuditSafe({
            userId,
            userRole: userData.role,
            action: "ACCOUNT_LOCKED",
            entityType: "AUTH",
            entityId: userId,
            details: { failedCount, lockoutMinutes: LOCKOUT_MINUTES },
          });
        }

        await userDoc.ref.update(updates);

        await logAuditSafe({
          userId,
          userRole: userData.role,
          action: "LOGIN_FAILED_WRONG_PASSWORD",
          entityType: "AUTH",
          entityId: userId,
          details: {
            failedCount,
            platform,
            appVersion,
          },
        });

        throw new HttpsError(
          "unauthenticated",
          "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
        );
      }

      // 5. Validate Device Binding (For mobile app logins: REP or SUPERVISOR)
      if (
        (userData.role === "REP" || userData.role === "SUPERVISOR") &&
        installationDeviceId
      ) {
        if (
          userData.deviceBindingStatus === "BOUND" &&
          userData.boundDeviceIdHash
        ) {
          // Compare against stored device hash
          const storedDeviceHash = userData.boundDeviceIdHash;
          const deviceMatches = await bcrypt.compare(
            installationDeviceId,
            storedDeviceHash,
          );

          if (!deviceMatches) {
            const pendingSnapshot = await db
              .collection("deviceBindings")
              .where("userId", "==", userId)
              .where("status", "==", "PENDING_REPLACEMENT")
              .limit(1)
              .get();

            if (pendingSnapshot.empty) {
              const pendingHash = await bcrypt.hash(
                installationDeviceId,
                BCRYPT_SALT_ROUNDS,
              );
              const pendingRef = db.collection("deviceBindings").doc();
              await pendingRef.set({
                bindingId: pendingRef.id,
                userId,
                userNameAr: userData.userNameAr || userData.username || "",
                regionNo: userData.regionNo || "",
                branchId: userData.branchId || "",
                deviceIdHash: pendingHash,
                devicePlatform: platform || "Unknown",
                deviceLabel: `${platform || "Unknown"} - ${appVersion || "Unknown"}`,
                appVersion: appVersion || "Unknown",
                status: "PENDING_REPLACEMENT",
                requestedAt: FieldValue.serverTimestamp(),
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              });
            }

            await logAuditSafe({
              userId,
              userRole: userData.role,
              action: "LOGIN_FAILED_DEVICE_MISMATCH",
              entityType: "AUTH",
              entityId: userId,
              details: { platform, appVersion },
            });

            throw new HttpsError(
              "unauthenticated",
              "بيانات الاعتماد غير صحيحة. | Invalid credentials.",
            );
          }
        } else {
          // First login or unbound — bind device
          const deviceIdHash = await bcrypt.hash(
            installationDeviceId,
            BCRYPT_SALT_ROUNDS,
          );

          await userDoc.ref.update({
            deviceBindingStatus: "BOUND",
            boundDeviceIdHash: deviceIdHash,
            boundDevicePlatform: platform || "Unknown",
            boundDeviceLabel: `${platform || "Unknown"} - ${appVersion || "Unknown"}`,
            updatedAt: FieldValue.serverTimestamp(),
          });

          // Create device binding record
          const bindingRef = db.collection("deviceBindings").doc();
          await bindingRef.set({
            bindingId: bindingRef.id,
            userId,
            userNameAr: userData.userNameAr || userData.username || "",
            regionNo: userData.regionNo || "",
            branchId: userData.branchId || "",
            deviceIdHash,
            devicePlatform: platform || "Unknown",
            deviceLabel: `${platform || "Unknown"} - ${appVersion || "Unknown"}`,
            appVersion: appVersion || "Unknown",
            status: "ACTIVE",
            boundAt: FieldValue.serverTimestamp(),
            lastActiveAt: FieldValue.serverTimestamp(),
            fcmTokenHash: fcmToken ? "[SET]" : null,
            fcmTokenUpdatedAt: fcmToken ? FieldValue.serverTimestamp() : null,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });

          await logAuditSafe({
            userId,
            userRole: userData.role,
            action: "DEVICE_BOUND",
            entityType: "DEVICE_BINDING",
            entityId: bindingRef.id,
            details: { platform, appVersion },
            deviceBindingId: bindingRef.id,
          });
        }
      }

      // 6. Success — reset failed count, update last login
      const loginUpdates: Record<string, any> = {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      // Store FCM token for push notifications
      if (fcmToken) {
        loginUpdates.fcmToken = fcmToken;
        loginUpdates.fcmTokenUpdatedAt = FieldValue.serverTimestamp();
      }

      await userDoc.ref.update(loginUpdates);

      // 7. Update device binding last active
      const activeBindings = await db
        .collection("deviceBindings")
        .where("userId", "==", userId)
        .where("status", "==", "ACTIVE")
        .limit(1)
        .get();

      if (!activeBindings.empty) {
        await activeBindings.docs[0].ref.update({
          lastActiveAt: FieldValue.serverTimestamp(),
          appVersion: appVersion || "Unknown",
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      // 8. Build custom claims
      const currentSessionVersion =
        typeof userData.sessionVersion === "number"
          ? userData.sessionVersion
          : 0;
      const orgClaims = await buildCompactOrgClaims({
        role: userData.role,
        departmentId: userData.departmentId,
        customRoleIds: userData.customRoleIds,
      });
      const customClaims = {
        role: userData.role,
        branchId: userData.branchId || null,
        regionNo: userData.regionNo || null,
        allowedRegionNos: userData.allowedRegionNos || [userData.regionNo],
        sessionVersion: currentSessionVersion,
        mustChangePassword: userData.mustChangePassword || false,
        userNameAr: userData.userNameAr || null,
        userNameEn: userData.userNameEn || null,
        ...orgClaims,
      };

      // 9. Ensure Firebase Auth user exists with correct claims
      try {
        await getAuth().getUser(userId);
        // Update claims on every login to keep them fresh
        await getAuth().setCustomUserClaims(userId, customClaims);
      } catch (e: any) {
        if (e.code === "auth/user-not-found") {
          await getAuth().createUser({
            uid: userId,
            displayName: userData.userNameAr || userData.username,
          });
          await getAuth().setCustomUserClaims(userId, customClaims);
        } else {
          throw e;
        }
      }

      // 10. Create custom token
      const token = await getAuth().createCustomToken(userId, customClaims);

      // 11. Audit log — successful login
      await clearLoginRateLimit(rawInput);
      await logAuditSafe({
        userId,
        userRole: userData.role,
        action: "LOGIN_SUCCESS",
        entityType: "AUTH",
        entityId: userId,
        details: {
          platform,
          appVersion,
          mustChangePassword: userData.mustChangePassword,
          regionNo: userData.regionNo,
        },
      });

      return {
        success: true,
        userId,
        token,
        mustChangePassword: userData.mustChangePassword || false,
        userNameAr: userData.userNameAr,
        userNameEn: userData.userNameEn || null,
        userNo: userData.userNo || userData.regionNo,
        role: userData.role,
        allowedRegionNos: userData.allowedRegionNos || [userData.regionNo],
        branchId: userData.branchId,
        regionNo: userData.regionNo,
        departmentId: userData.departmentId || null,
        managerId: userData.managerId || null,
        jobTitleAr: userData.jobTitleAr || null,
        jobTitleEn: userData.jobTitleEn || null,
        customRoleIds: sanitizeCustomRoleIds(userData.customRoleIds),
        sessionVersion: userData.sessionVersion || 0,
      };
    } catch (error: any) {
      if (error instanceof HttpsError) {
        throw error;
      }
      console.error("Authentication error:", error);
      throw new HttpsError(
        "internal",
        "حدث خطأ في الخادم. | Internal server error.",
      );
    }
  },
);

/**
 * Utility: Hash a password with bcrypt.
 * Used by other functions for consistent hashing.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

/**
 * Utility: Verify a password against a bcrypt hash.
 */
export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
