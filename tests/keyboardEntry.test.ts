import { describe, expect, it } from "vitest";
import {
  daysFromKey,
  evaluateAmount,
  isSum,
  parseQuickEntry,
  parseSmartDate,
  stepDate,
  typeFromAmountKey,
  typeFromKey,
  usualBooks,
} from "@/core/voucher/keyboardEntry";

const year = { fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31) };
const today = new Date(2026, 11, 21, 15, 30);
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe("short dates", () => {
  const read = (text: string, base?: Date) => parseSmartDate(text, { ...year, today, base });

  it("reads today, yesterday and a day of the month", () => {
    expect(read("t")).toEqual(d(2026, 12, 21));
    expect(read("y")).toEqual(d(2026, 12, 20));
    expect(read("5")).toEqual(d(2026, 12, 5));
    expect(read("5", d(2026, 6, 30))).toEqual(d(2026, 6, 5));
  });

  it("puts day and month in the right year of the FY", () => {
    expect(read("5/4")).toEqual(d(2026, 4, 5));
    expect(read("5/2")).toEqual(d(2027, 2, 5));
    expect(read("15 jan")).toEqual(d(2027, 1, 15));
    expect(read("1.10")).toEqual(d(2026, 10, 1));
  });

  it("reads a full date, two or four digit year", () => {
    expect(read("05-04-26")).toEqual(d(2026, 4, 5));
    expect(read("5/4/2027")).toEqual(d(2027, 4, 5));
  });

  it("reads the way the form writes it, also with another day put in", () => {
    expect(read("Mon, 21 Dec 2026")).toEqual(d(2026, 12, 21));
    expect(read("Mon, 24 Dec 2026")).toEqual(d(2026, 12, 24));
    expect(read("thursday 1 apr 2027")).toEqual(d(2027, 4, 1));
    expect(read("Mon")).toBeNull();
  });

  it("refuses what is not a date", () => {
    for (const text of ["", "0", "32", "31/6", "5/13", "abc", "5/4/123", "30 feb"]) {
      expect(read(text)).toBeNull();
    }
  });
});

describe("the day from the keyboard", () => {
  it("goes a day up or down with ↑ and ↓, whatever is typed", () => {
    expect(daysFromKey("ArrowUp", false)).toBe(1);
    expect(daysFromKey("ArrowDown", false)).toBe(-1);
    expect(daysFromKey("+", false)).toBe(1);
  });

  it("goes with ← → and − only while the whole date is marked: they are for typing otherwise", () => {
    expect(daysFromKey("ArrowRight", true)).toBe(1);
    expect(daysFromKey("ArrowLeft", true)).toBe(-1);
    expect(daysFromKey("-", true)).toBe(-1);
    expect(daysFromKey("ArrowRight", false)).toBe(0);
    expect(daysFromKey("ArrowLeft", false)).toBe(0);
    expect(daysFromKey("-", false)).toBe(0);
  });

  it("does not leave the year, as no entry can be saved outside it", () => {
    expect(stepDate(d(2026, 12, 31), 1, year)).toEqual(d(2027, 1, 1));
    expect(stepDate(d(2027, 3, 31), 1, { ...year, fyEnd: new Date(2027, 2, 31, 23, 59) })).toEqual(d(2027, 3, 31));
    expect(stepDate(d(2026, 4, 1), -1, year)).toEqual(d(2026, 4, 1));
    expect(stepDate(d(2028, 6, 5), -1, year)).toEqual(d(2027, 3, 31));
    // A date that belongs to no year, as in a calculator.
    expect(stepDate(d(2027, 3, 31), 1, {})).toEqual(d(2027, 4, 1));
    expect(stepDate(d(2027, 3, 31), 1, { fyEnd: d(2027, 3, 31) })).toEqual(d(2027, 3, 31));
  });

  it("leaves every other key to the box", () => {
    for (const key of ["5", "/", "t", "Enter", "Tab", "Backspace"]) expect(daysFromKey(key, true)).toBe(0);
  });
});

describe("amounts as sums", () => {
  it("works out sums", () => {
    expect(evaluateAmount("1250*12")).toBe(15000);
    expect(evaluateAmount("45,000 + 1,800")).toBe(46800);
    expect(evaluateAmount("(500+250)/2")).toBe(375);
    expect(evaluateAmount("100/3")).toBe(33.33);
    expect(evaluateAmount("2 x 300")).toBe(600);
    expect(evaluateAmount("₹ 1,00,000")).toBe(100000);
    expect(evaluateAmount("-50+100")).toBe(50);
    // A point with nothing behind it yet.
    expect(evaluateAmount("1250.")).toBe(1250);
    expect(evaluateAmount("1250.+.5")).toBe(1250.5);
  });

  it("refuses what is not a sum", () => {
    for (const text of ["", "abc", "1+", "5/0", "(1+2", "2**3", "1e5", "1.2.3", ".", "alert(1)"]) {
      expect(evaluateAmount(text)).toBeNull();
    }
  });

  it("tells a sum from a plain number", () => {
    expect(isSum("1250*12")).toBe(true);
    expect(isSum("45,000")).toBe(false);
    expect(isSum("-500")).toBe(false);
  });
});

describe("keys and quick entry", () => {
  it("maps D and C to the type", () => {
    expect(typeFromKey("d")).toBe("DR");
    expect(typeFromKey("C")).toBe("CR");
    expect(typeFromKey("+")).toBe("CR");
    expect(typeFromKey("=")).toBe("CR");
    expect(typeFromKey("-")).toBe("DR");
    expect(typeFromKey("x")).toBeNull();
  });

  it("goes up with ↑ and down with ↓ on the arrow", () => {
    expect(typeFromKey("ArrowUp")).toBe("CR");
    expect(typeFromKey("ArrowDown")).toBe("DR");
  });

  it("sets CR and DR from the amount, where + and − after a figure are a sum", () => {
    const press = (key: string, more: { shiftKey?: boolean; ctrlKey?: boolean; atStart?: boolean; type?: "CR" | "DR" } = {}) =>
      typeFromAmountKey({ key, shiftKey: !!more.shiftKey, ctrlKey: !!more.ctrlKey }, more.type ?? "CR", !!more.atStart);
    expect(press("d")).toBe("DR");
    expect(press("C", { shiftKey: true })).toBe("CR");
    expect(press("+", { atStart: true })).toBe("CR");
    expect(press("-", { atStart: true })).toBe("DR");
    expect(press("+")).toBeNull();
    expect(press("-")).toBeNull();
    // Copying the amount is no answer to CR or DR, and neither is moving in it.
    expect(press("c", { ctrlKey: true })).toBeNull();
    expect(press("ArrowUp")).toBeNull();
    expect(press("5", { atStart: true })).toBeNull();
    expect(press("ArrowUp", { shiftKey: true })).toBe("CR");
    expect(press("ArrowDown", { shiftKey: true })).toBe("DR");
    expect(press(" ", { shiftKey: true, type: "CR" })).toBe("DR");
    expect(press(" ", { shiftKey: true, type: "DR" })).toBe("CR");
  });

  it("reads 'rent 45000' typed in search", () => {
    expect(parseQuickEntry("rent 45000")).toEqual({ words: "rent", amount: 45000 });
    expect(parseQuickEntry("1250*12 office rent")).toEqual({ words: "office rent", amount: 15000 });
    expect(parseQuickEntry("rent")).toBeNull();
    expect(parseQuickEntry("45000 0")).toBeNull();
  });
});

describe("quick entry books and type", () => {
  it("finds the book by its words", async () => {
    const { matchBooks } = await import("@/core/voucher/keyboardEntry");
    const books = [{ name: "Office Rent" }, { name: "Rent" }, { name: "Salary" }, { name: "HDFC Bank Current" }];
    expect(matchBooks(books, "rent").map((b) => b.name)).toEqual(["Rent", "Office Rent"]);
    expect(matchBooks(books, "shop rent").map((b) => b.name)).toEqual(["Rent", "Office Rent"]);
    expect(matchBooks(books, "xyz")).toEqual([]);
  });

  it("guesses money out from an account, money in on 'received'", async () => {
    const { guessEntryType } = await import("@/core/voucher/keyboardEntry");
    expect(guessEntryType("rent")).toBe("DR");
    expect(guessEntryType("sale received")).toBe("CR");
    expect(guessEntryType("fees from client")).toBe("CR");
  });
});

describe("narrations used before", () => {
  it("lists the newest wording per book, once", async () => {
    const { pastNarrations } = await import("@/core/voucher/keyboardEntry");
    const rows = [
      { particular: "Rent for April", date: new Date(2026, 3, 5), primaryBook: "bank", secondaryBook: "rent" },
      { particular: "rent for april ", date: new Date(2026, 3, 6), primaryBook: "rent", secondaryBook: "bank" },
      { particular: "Rent for May", date: new Date(2026, 4, 5), primaryBook: "bank", secondaryBook: "rent" },
      { particular: "Salary", date: new Date(2026, 4, 7), primaryBook: "bank", secondaryBook: "salary" },
      { particular: "", date: new Date(2026, 4, 8), primaryBook: "bank", secondaryBook: "rent" },
    ];
    expect(pastNarrations(rows, "rent")).toEqual(["Rent for May", "rent for april"]);
    expect(pastNarrations(rows, "salary")).toEqual(["Salary"]);
    expect(pastNarrations(rows, "none")).toEqual([]);
  });
});

describe("books offered first on a phone", () => {
  const row = (type: "CR" | "DR", primaryBook: string, secondaryBook?: string) => ({ type, primaryBook, secondaryBook });

  it("puts the ones used most with this type first, from either side of the entry", () => {
    const rows = [
      row("DR", "bank", "rent"),
      row("DR", "bank", "food"),
      row("DR", "food", "bank"),
      row("CR", "bank", "fees"),
      row("CR", "bank", "fees"),
      row("CR", "bank", "fees"),
      row("CR", "bank", "rent"),
    ];
    expect(usualBooks(rows, "bank", "DR")).toEqual(["food", "rent", "fees"]);
    expect(usualBooks(rows, "bank", "CR")).toEqual(["fees", "rent", "food"]);
    expect(usualBooks(rows, "bank", "DR", 1)).toEqual(["food"]);
  });

  it("leaves out entries with no other book, and the book itself", () => {
    expect(usualBooks([row("DR", "bank"), row("DR", "bank", "bank")], "bank", "DR")).toEqual([]);
  });
});
