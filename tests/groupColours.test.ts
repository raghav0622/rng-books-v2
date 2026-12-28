import { describe, expect, it } from "vitest";
import { NO_GROUP, bookColour, contrast, groupColours, initials, spareColour } from "@/core/group/colours";
import { BALANCE_SHEET_GROUP_ID as BS, CAPITAL_ACCOUNT_GROUP_ID as CAP } from "@/core/group/_schema";
import { DEFAULT_GROUPS, makeDefaultGroups } from "@/core/group/defaults";
import { GREEN, RED, tokens } from "@/core/theme/tokens";

type Row = { id: string; name: string; type: "Account" | "Ledger"; group: string };
const roots: Row[] = [
  { id: BS, name: "Balance Sheet", type: "Account", group: "" },
  { id: CAP, name: "Capital A/c", type: "Ledger", group: "" },
];
const group = (id: string, name: string, parent: string = CAP): Row => ({ id, name, type: parent === BS ? "Account" : "Ledger", group: parent });
const standard = [...roots, ...makeDefaultGroups()];

/** How far it is from a grey, 0 to 255. */
const strength = (hex: string) => {
  const parts = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return Math.max(...parts) - Math.min(...parts);
};

describe("the colour of a group", () => {
  it("gives every standard group one of its own", () => {
    const colours = groupColours(standard);
    const taken = DEFAULT_GROUPS.map((item) => colours.get("default-" + item.slug)!.c);
    expect(new Set(taken).size).toBe(DEFAULT_GROUPS.length);
    expect(taken).not.toContain(NO_GROUP.c);
  });

  it("keeps the colour of a standard group that got another name", () => {
    const renamed = standard.map((row) => (row.id === "default-bank-accounts" ? { ...row, name: "Mere khate" } : row));
    expect(groupColours(renamed).get("default-bank-accounts")).toEqual(groupColours(standard).get("default-bank-accounts"));
  });

  it("knows the standard groups of older years by their names", () => {
    const old = groupColours([...roots, group("a1", " bank accounts ", BS), group("a2", "Drawings")]);
    const now = groupColours(standard);
    expect(old.get("a1")).toEqual(now.get("default-bank-accounts"));
    expect(old.get("a2")).toEqual(now.get("default-drawings"));
  });

  it("makes groups inside a group shades of it, each a different one", () => {
    const inside = ["Office", "Staff", "Vehicle", "Site", "Travel"].map((name, i) => group("s" + i, name, "default-indirect-expenses"));
    const colours = groupColours([...standard, ...inside]);
    const shades = inside.map((row) => colours.get(row.id)!.c);
    expect(new Set([...shades, colours.get("default-indirect-expenses")!.c]).size).toBe(6);
    // Another family of colours for the groups in Drawings.
    const home = groupColours([...standard, group("s0", "Office", "default-drawings")]).get("s0")!.c;
    expect(home).not.toBe(shades[0]);
  });

  it("colours a group of one's own by what it stands for, but not the same as the standard one", () => {
    const colours = groupColours([...standard, group("own", "Purane bank khate", BS)]);
    expect(colours.get("own")!.c).not.toBe(colours.get("default-bank-accounts")!.c);
    // The standard one is not there: then it has that colour itself.
    expect(groupColours([...roots, group("own", "Purane bank khate", BS)]).get("own")).toEqual(colours.get("default-bank-accounts"));
  });

  it("gives groups that say nothing different colours", () => {
    const own = ["Shaadi", "Khet", "Dukaan", "Makaan", "Bachche", "Gaadi"].map((name, i) => group("own" + i, name));
    const colours = groupColours([...standard, ...own]);
    const taken = own.map((row) => colours.get(row.id)!.c);
    expect(new Set(taken).size).toBe(own.length);
    DEFAULT_GROUPS.forEach((item) => expect(taken).not.toContain(colours.get("default-" + item.slug)!.c));
  });

  it("does not depend on the order the groups come in", () => {
    const rows = [...standard, group("x", "Shaadi"), group("y", "Khet"), group("z", "Andar", "x"), group("w", "Aur andar", "z")];
    const list = (all: Row[]) => Array.from(groupColours(all)).sort();
    expect(list([...rows].reverse())).toEqual(list(rows));
  });

  it("is a quiet one that can always be read, however many groups there are", () => {
    const many: Row[] = [];
    [...standard.map((row) => row.id)].forEach((id) => {
      for (let i = 0; i < 9; i++) {
        many.push(group(`${id}-${i}`, "Group " + i, id));
        many.push(group(`${id}-${i}-in`, "Inside " + i, `${id}-${i}`));
      }
    });
    const colours = groupColours([...standard, ...many]);
    expect(colours.size).toBe(standard.length + many.length);
    colours.forEach(({ c, on, tint }, id) => {
      expect(strength(c), id + c).toBeLessThanOrEqual(18);
      expect(contrast(c, "#FFFFFF"), id + c).toBeLessThan(1.4);
      expect(contrast(on, c), id).toBeGreaterThanOrEqual(9);
      // Ink, green and red are read on the light cards that lie on it.
      [tokens.ink, GREEN, RED].forEach((text) => expect(contrast(text, tint), id + text).toBeGreaterThanOrEqual(4.5));
    });
  });

  it("does not hang on groups that contain each other", () => {
    const colours = groupColours([...roots, group("a", "One", "b"), group("b", "Two", "a")]);
    expect(colours.get("a")).toBeDefined();
    expect(colours.get("b")).toBeDefined();
  });
});

describe("the colour of a book", () => {
  it("is that of its group, and plain without one", () => {
    const colours = groupColours(standard);
    expect(bookColour({ group: "default-cash-in-hand" }, colours)).toBe(colours.get("default-cash-in-hand"));
    expect(bookColour({ group: BS }, colours)).toBe(NO_GROUP);
    expect(bookColour({ group: CAP }, colours)).toBe(NO_GROUP);
    expect(bookColour({ group: "gone" }, colours)).toBe(NO_GROUP);
    expect(bookColour(undefined, colours)).toBe(NO_GROUP);
    expect(contrast(NO_GROUP.on, NO_GROUP.c)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("a colour for something without a group, such as a company", () => {
  it("is the same every time", () => {
    expect(spareColour("Sharma Design Studio")).toEqual(spareColour("Sharma Design Studio"));
    const names = ["Asha Sharma", "Ramesh Sharma HUF", "New Firm", "Raghav Goyal", "Goyal Traders", "R.N. Goyal & Associates"];
    expect(new Set(names.map((name) => spareColour(name).c)).size).toBeGreaterThan(2);
    names.forEach((name) => expect(strength(spareColour(name).c)).toBeLessThanOrEqual(18));
  });
});

describe("the letters that stand for a book", () => {
  it.each([
    ["Cash", "C"],
    ["Grocery & Milk", "GM"],
    ["SBI Savings A/c", "SS"],
    ["PPF A/c", "P"],
    ["Petrol / CNG", "PC"],
    ["RD 2 years", "RY"],
    ["  gst payable", "GP"],
    ["2024 Loan", "L"],
    ["घर खर्च", "घख"],
    ["कैश", "कै"],
    ["1234", "1"],
    ["", "?"],
  ])("%s is %s", (name, letters) => expect(initials(name)).toBe(letters));
});
