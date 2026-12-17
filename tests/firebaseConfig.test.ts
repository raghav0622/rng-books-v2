import { describe, expect, it } from "vitest";
import { DEV_FALLBACK, pickFirebaseConfig } from "@/core/firebaseConfig";

const full = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "key-v2",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "rng-books-v2.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "rng-books-v2",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:2:web:3",
};

describe("pickFirebaseConfig", () => {
  it("uses the site's own project when the variables are set", () => {
    const config = pickFirebaseConfig(full, "production");
    expect(config?.projectId).toBe("rng-books-v2");
    expect(config?.apiKey).toBe("key-v2");
  });

  it("never falls back to the old app's project in a live build", () => {
    expect(pickFirebaseConfig({}, "production")).toBeNull();
    // An .env.local with empty lines counts as not set.
    const blank = Object.fromEntries(Object.keys(full).map((k) => [k, "  "]));
    expect(pickFirebaseConfig(blank, "production")).toBeNull();
  });

  it("refuses a half-filled set (missing project id)", () => {
    const { NEXT_PUBLIC_FIREBASE_PROJECT_ID: _drop, ...partial } = full;
    expect(pickFirebaseConfig(partial, "production")).toBeNull();
  });

  it("only `next dev` uses the test project when nothing is set", () => {
    expect(pickFirebaseConfig({}, "development")).toEqual(DEV_FALLBACK);
    expect(pickFirebaseConfig({}, "test")).toBeNull();
  });

  it("filled variables win over the dev fallback", () => {
    expect(pickFirebaseConfig(full, "development")?.projectId).toBe("rng-books-v2");
  });
});
