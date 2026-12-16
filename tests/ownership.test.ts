import { describe, expect, it } from "vitest";
import {
  assertDocOwnedByUser,
  docOwnedByUser,
} from "@/core/ownership";
import { APIError } from "@/rng-resource";

describe("docOwnedByUser", () => {
  it("accepts matching userId", () => {
    expect(docOwnedByUser("u1", "u1")).toBe(true);
  });

  it("rejects mismatch, empty, and missing userId", () => {
    expect(docOwnedByUser("u1", "u2")).toBe(false);
    expect(docOwnedByUser("", "u1")).toBe(false);
    expect(docOwnedByUser(undefined, "u1")).toBe(false);
    expect(docOwnedByUser(null, "u1")).toBe(false);
  });
});

describe("assertDocOwnedByUser", () => {
  it("throws APIError when not owned", () => {
    expect(() => assertDocOwnedByUser("other", "u1")).toThrow(APIError);
  });
});