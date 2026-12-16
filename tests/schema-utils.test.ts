import { describe, expect, it } from "vitest";
import { cleanEmpty, toFirestorePayload } from "@/schema-utils";

describe("schema-utils", () => {
  it("cleanEmpty turns undefined fields into null", () => {
    expect(cleanEmpty({ a: 1, b: undefined, c: "x" })).toEqual({
      a: 1,
      b: null,
      c: "x",
    });
  });

  it("toFirestorePayload converts Timestamp-like values and strips undefined", () => {
    const date = new Date("2024-04-01T00:00:00.000Z");
    const timestamp = { toDate: () => date };
    const payload = toFirestorePayload({
      when: timestamp,
      nested: { amt: 10, skip: undefined },
      list: [timestamp],
    });
    expect(payload).toEqual({
      when: date,
      nested: { amt: 10 },
      list: [date],
    });
  });
});