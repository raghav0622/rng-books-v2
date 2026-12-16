import { describe, expect, it } from "vitest";
import { assertRevision } from "@/core/year/revision";
import { APIError } from "@/rng-resource";

describe("assertRevision", () => {
  it("allows equal or higher local revision", () => {
    expect(() => assertRevision(3, 3)).not.toThrow();
    expect(() => assertRevision(5, 2)).not.toThrow();
  });

  it("treats missing remote revision as 0", () => {
    expect(() => assertRevision(0, undefined)).not.toThrow();
  });

  it("aborts when remote revision is ahead", () => {
    expect(() => assertRevision(2, 3)).toThrow(APIError);
    expect(() => assertRevision(2, 3)).toThrow(/another window/i);
  });
});