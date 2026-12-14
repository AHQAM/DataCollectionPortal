import { describe, it, expect } from "vitest";
import {
  auth,
  db,
  functions,
  storage,
  appCheckReady,
  initAppCheck,
  connectEmulators,
  resolveAppCheckProvider,
} from "../firebase";

describe("Firebase Initialization Module", () => {
  it("exports core Firebase service instances", () => {
    expect(auth).toBeDefined();
    expect(db).toBeDefined();
    expect(functions).toBeDefined();
    expect(storage).toBeDefined();
  });

  it("exposes App Check initialization readiness", async () => {
    const ready = await appCheckReady;
    expect(ready === null || typeof ready === "object").toBe(true);
  });

  it("handles connectEmulators gracefully without throwing", () => {
    expect(() => connectEmulators()).not.toThrow();
  });

  it("initAppCheck handles missing keys safely", async () => {
    const result = await initAppCheck();
    // In test environment without explicit recaptcha site key env set, it safely returns null or initialized instance
    expect(result === null || typeof result === "object").toBe(true);
  });

  it("uses the V3 provider when only a V3 site key is configured", () => {
    expect(resolveAppCheckProvider({ v3SiteKey: "v3-key" })).toEqual({
      provider: "v3",
      siteKey: "v3-key",
    });
  });

  it("uses the Enterprise provider when only an Enterprise site key is configured", () => {
    expect(
      resolveAppCheckProvider({ enterpriseSiteKey: "enterprise-key" }),
    ).toEqual({
      provider: "enterprise",
      siteKey: "enterprise-key",
    });
  });

  it("returns no provider when the explicitly selected key is missing", () => {
    expect(
      resolveAppCheckProvider({
        v3SiteKey: "v3-key",
        preferredProvider: "enterprise",
      }),
    ).toBeNull();
  });
});
