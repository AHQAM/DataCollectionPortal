# Security & System Audit Report - Data Collection Portal

**Date:** 2026-12-14
**Status:** Local remediation complete — awaiting `origin/main` push, CI verification, and post-deploy production validation
**Evaluated by:** Project engineering review

---

## Executive Summary

All critical and high-severity security, dependency, backend-scoping, rules, mobile, and CI findings from the `2026-10-22` review have been remediated in the codebase.

Before treating a release as production-certified, the remaining operational gates must complete after pushing `main`:

1. **GitHub Actions CI**: confirm green runs for `web-ci.yml`, `firebase-ci.yml` (including Firestore & Storage emulator rules tests), and `flutter-ci.yml`.
2. **Legacy Data Migration**: run `npm run migrate:device-identifiers` in `firebase/functions` against staging/production Firestore if legacy plaintext `deviceId` / `boundDeviceId` fields exist.
3. **Production Validation**: execute a post-deploy smoke test (auth, device replacement lifecycle, submission, export, and CSP/App Check verification).

---

## 1. Remediation Matrix & Current State

| Audit Finding / Technical Debt              | Prior State                                                                                             | Remediated State                                                                                                                                                                                                                                                                  |   Status    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| **Hard-Coded Database ID**                  | Direct `'datacollectionportal'` duplicated across Functions & mobile                                    | Centralized in `firebase/functions/src/config/db.ts` (`FIRESTORE_DATABASE_ID`) and `mobile/lib/core/constants/app_constants.dart` (`--dart-define=FIRESTORE_DATABASE_ID`).                                                                                                        | ✅ Resolved |
| **Dependency Vulnerabilities & Legacy SDK** | 7 high (web incl. abandoned `xlsx`), 1 high + 9 moderate (functions), legacy `firebase-admin` v13       | Replaced `xlsx` with `@e965/xlsx`, upgraded `firebase-admin` to v14 modular APIs, patched transitive deps (**0 prod vulnerabilities** in web and functions), CI gate at `high`.                                                                                                   | ✅ Resolved |
| **Backend Scoping & Auth Hardening**        | Incomplete rep/branch scoping, plaintext `deviceId`, account enumeration, unguarded demo wipe           | Enforced rep ownership & supervisor branch scoping, generic auth errors, cross-tab inactivity logout, rate-limited password resets, chunked batches (<=450), guarded `wipeDemoData`, hashed device IDs + guarded migration script, complete pending device replacement lifecycle. | ✅ Resolved |
| **Security Rules & Hosting CSP**            | Hosting `script-src` allowed `'unsafe-inline'`; Storage rules omitted from CI deploy                    | Hardened `firestore.rules` and `storage.rules`, removed `'unsafe-inline'` from Hosting `script-src` CSP, added Storage rules to `firebase-ci.yml` deploy.                                                                                                                         | ✅ Resolved |
| **Monolithic Admin & Mobile Components**    | Oversized monolithic UI components and screens                                                          | Decomposed into focused subcomponents (`requests/`, `import/`, `form-builder/`, `user-import/`, `branches/`, `supervisor-matrix/`) and modular Flutter widgets.                                                                                                                   | ✅ Resolved |
| **Git Repository & Build Hygiene**          | Tracked build artifacts (`firebase/public/assets/*`, `firebase/functions/lib/*`, `functions_list.json`) | Untracked generated artifacts, updated `.gitignore` and `eslint.config.js`, split Vite vendor chunks, pinned Flutter `pubspec.yaml` versions.                                                                                                                                     | ✅ Resolved |
| **CI/CD Stability & Controls**              | Audit threshold at `critical`, missing concurrency/timeouts/caches                                      | Raised prod audit gate to `--omit=dev --audit-level=high`, added concurrency cancellation, job timeouts, and dependency caching across Web, Firebase, and Flutter workflows.                                                                                                      | ✅ Resolved |
| **Lint & Code Quality**                     | Local lint failures (`dev-dist/`, `functions/coverage/`), unused vars, missing hook dependency          | Fixed ESLint ignores, removed unused variables/imports and hook-deps warnings (**0 errors**). Remaining warnings are `@typescript-eslint/no-explicit-any` (tracked for gradual typing).                                                                                           | 🟡 Improved |
| **Production Deployment Validation**        | Pending post-remediation verification                                                                   | Awaiting `origin/main` push, green GitHub Actions (including emulator rules & Flutter tests), optional legacy device-ID migration, and live smoke test.                                                                                                                           | ⏳ Pending  |

---

## 2. Security Posture Summary

### 2.1 Firestore & Storage Security Rules (`firebase/firestore.rules`, `firebase/storage.rules`)

- **Role-Based Access Control (RBAC):** Enforced via Firebase Auth Custom Claims (`ADMIN`, `SUPERVISOR`, `REP`) with session-version validation.
- **Data Scoping:** Reps are scoped to assigned records and authorized regions; supervisors are scoped to their branch/region matrix.
- **Trusted Function Ingestion:** Direct client writes to critical workflow collections are denied and routed through validated Gen 2 Cloud Functions.
- **Storage Isolation:** `imports/`, `exports/`, and `uploads/` paths are restricted by role, ownership, and content type, with direct deletes blocked.
- **Automated Coverage:** Emulator tests in `firebase/functions/src/__tests__/firestore.rules.test.ts` and `storage.rules.test.ts` run in `firebase-ci.yml`.

### 2.2 Cloud Functions & Web Hosting Security

- **Authentication & Device Binding:** `authenticateWithRegionPassword` uses bcrypt password verification, lockout ordering, identifier rate limiting, generic anti-enumeration failure responses, and hashed device binding (`deviceBindings` lifecycle with approval/rejection and session revocation).
- **Audit Logging:** Centralized `auditLogger.ts` scrubs sensitive fields (`password`, `token`, `secret`, `installationDeviceId`) before writing immutable audit records.
- **Export & Payload Protection:** Export endpoints sanitize CSV cells against formula injection (`=`, `+`, `-`, `@`), enforce record/byte ceilings, and guard against mass assignment.
- **Hosting Headers:** HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and strict CSP without `'unsafe-inline'` in `script-src`.

---

## 3. Latest Local Verification (`2026-12-14`)

| Component            | Check                                   | Verified Result                                  |
| -------------------- | --------------------------------------- | ------------------------------------------------ |
| **Web**              | `npm run typecheck` (`tsc --noEmit`)    | ✅ 0 errors                                      |
|                      | `npx eslint .`                          | ✅ 0 errors (0 unused-vars / hook-deps warnings) |
|                      | `prettier --check --end-of-line auto .` | ✅ Passed                                        |
|                      | `npm test` (`vitest run`)               | ✅ 35 / 35 files, 219 / 219 tests passed         |
|                      | `npm audit --omit=dev`                  | ✅ 0 vulnerabilities                             |
| **Cloud Functions**  | `npm run build`                         | ✅ Passed (43 endpoints generated)               |
|                      | `jest --runInBand`                      | ✅ 18 / 18 suites, 87 / 87 tests passed          |
|                      | `npm audit --omit=dev`                  | ✅ 0 vulnerabilities                             |
| **Mobile (Flutter)** | `dart format --set-exit-if-changed .`   | ✅ 84 files, 0 changed                           |
|                      | `flutter analyze`                       | ✅ No issues found                               |
