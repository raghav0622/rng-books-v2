import { describe, expect, it } from "vitest";
import { changedSince, hasSave, saveKey, withSave } from "@/core/year/saves";
import type { FyHeader } from "@/core/year/types";

const header = (more: Partial<FyHeader> = {}) => ({ revision: 57, ...more }) as FyHeader;
const save = (at: FyHeader, id: string, books: string[] = [], groups: string[] = []) => withSave(at, { id, books, groups });

describe("what the year remembers of its saves", () => {
  it("each save moves the year on by one, and is told apart by its id", () => {
    const one = save(header(), "a", ["cash", "rent"]);
    const other = save(header(), "b", ["cash"]);
    expect(one.revision).toBe(58);
    expect(saveKey(one)).not.toBe(saveKey(header()));
    expect(saveKey(one)).not.toBe(saveKey(other));
    expect(hasSave(one, "a")).toBe(true);
    expect(hasSave(one, "b")).toBe(false);
  });

  it("names the books and groups written since a copy was made", () => {
    const first = save(header(), "a", ["cash", "rent"]);
    const second = save(first, "b", ["cash", "bank"], ["g1"]);
    const since = (at: FyHeader) => {
      const changed = changedSince(second, saveKey(at));
      return [changed?.books.sort(), changed?.groups];
    };
    expect(since(first)).toEqual([["bank", "cash"], ["g1"]]);
    expect(since(header())).toEqual([["bank", "cash", "rent"], ["g1"]]);
    expect(since(second)).toEqual([[], []]);
  });

  it("does not guess when a save in between is not known", () => {
    const first = save(header(), "a", ["cash"]);
    // An older version of the app saves without a note of what it wrote.
    const old = { ...first, revision: 59 };
    expect(changedSince(old, saveKey(first))).toBeNull();
    const next = save(old, "c", ["bank"]);
    expect(changedSince(next, saveKey(first))).toBeNull();
    expect(changedSince(next, saveKey(old))).toEqual({ books: ["bank"], groups: [] });
    expect(changedSince(first, "12:gone")).toBeNull();
  });

  it("keeps the list short, and a very big save asks for everything", () => {
    let at = header();
    for (let i = 0; i < 100; i += 1) at = save(at, "s" + i, ["cash", "book" + i]);
    expect(at.saves!.length).toBeLessThanOrEqual(40);
    expect(changedSince(at, saveKey(header()))).toBeNull();
    const before = saveKey(at);
    const big = save(at, "big", Array.from({ length: 500 }, (_, i) => "b" + i));
    expect(changedSince(big, before)).toBeNull();
    expect(JSON.stringify(big.saves).length).toBeLessThan(12000);
  });
});
