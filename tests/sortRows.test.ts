import { describe, expect, it } from "vitest";
import { nextSort, sortRows } from "@/core/utils/sortRows";

const rows = [
  { name: "rent", amount: 500 },
  { name: "Bank", amount: 50 },
  { name: "", amount: 2000 },
  { name: "cash", amount: 50 },
];

describe("sorting rows by a column", () => {
  it("sorts text A to Z ignoring case, empty last", () => {
    expect(sortRows(rows, { key: "name", dir: "asc" }, (r, k) => r[k as "name"]).map((r) => r.name)).toEqual(["Bank", "cash", "rent", ""]);
    expect(sortRows(rows, { key: "name", dir: "desc" }, (r, k) => r[k as "name"]).map((r) => r.name)).toEqual(["rent", "cash", "Bank", ""]);
  });
  it("sorts numbers by size and keeps ties in order", () => {
    expect(sortRows(rows, { key: "amount", dir: "desc" }, (r) => r.amount).map((r) => r.name)).toEqual(["", "rent", "Bank", "cash"]);
  });
  it("flips the same column and starts a new one", () => {
    expect(nextSort({ key: "date", dir: "asc" }, "date")).toEqual({ key: "date", dir: "desc" });
    expect(nextSort({ key: "date", dir: "desc" }, "amount", "desc")).toEqual({ key: "amount", dir: "desc" });
  });
});
