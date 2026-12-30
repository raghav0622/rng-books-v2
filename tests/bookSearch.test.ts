import { describe, expect, it } from "vitest";
import { nameRank, searchBooks } from "../core/voucher/bookSearch";

const account = (name: string) => ({ name, recordType: "account-book" as const });
const ledger = (name: string) => ({ name, recordType: "ledger-book" as const });
/** As the form hands them over: accounts first, each kind from A to Z. */
const books = [
  account("Car"),
  account("Cash"),
  account("HDFC Current A/c"),
  account("Petty Cash Office"),
  ledger("Car Insurance"),
  ledger("Fees (Structural)"),
  ledger("House-Rent"),
  ledger("Office Rent"),
  ledger("दुकान किराया"),
];
/** Every heading with the names under it. */
function shown(text: string, all = books) {
  const { found, shelfOf } = searchBooks(all, text);
  const shelves: [string, string[]][] = [];
  for (const book of found) {
    const shelf = shelfOf(book);
    if (shelves.at(-1)?.[0] === shelf) shelves.at(-1)![1].push(book.name);
    else shelves.push([shelf, [book.name]]);
  }
  return shelves;
}

describe("how well a name answers what is typed", () => {
  it("is best when it begins with it, then when a word in it does, then only somewhere", () => {
    expect(nameRank("Rent of office", "rent")).toBe(0);
    expect(nameRank("Office Rent", "rent")).toBe(1);
    expect(nameRank("Office Rent", "rent off")).toBe(2);
    expect(nameRank("HDFC Current A/c", "rent")).toBe(3);
  });

  it("knows a new word after any sign, and in Hindi", () => {
    expect(nameRank("House-Rent", "RENT")).toBe(1);
    expect(nameRank("Fees (Structural)", "struct")).toBe(1);
    expect(nameRank("दुकान किराया", "कि")).toBe(1);
    expect(nameRank("Café Bill", "cafe")).toBe(0);
  });
});

describe("the list under a book's box", () => {
  it("has all books when nothing is typed", () => {
    expect(shown("")).toEqual([
      ["Accounts", ["Car", "Cash", "HDFC Current A/c", "Petty Cash Office"]],
      ["Ledgers", ["Car Insurance", "Fees (Structural)", "House-Rent", "Office Rent", "दुकान किराया"]],
    ]);
  });

  it("puts a name with it inside a word after all others: Enter takes the first", () => {
    expect(shown("rent")).toEqual([
      ["Ledgers", ["House-Rent", "Office Rent"]],
      ["Others with “rent”", ["HDFC Current A/c"]],
    ]);
  });

  it("begins with the kind that has the better name, accounts first when they are equal", () => {
    expect(shown("off")).toEqual([
      ["Ledgers", ["Office Rent"]],
      ["Accounts", ["Petty Cash Office"]],
    ]);
    expect(shown("car")).toEqual([
      ["Accounts", ["Car"]],
      ["Ledgers", ["Car Insurance"]],
    ]);
    expect(shown("cash")).toEqual([["Accounts", ["Cash", "Petty Cash Office"]]]);
  });

  it("needs no heading for the others when there is nothing better", () => {
    expect(shown("urrent")).toEqual([["Accounts", ["HDFC Current A/c"]]]);
    expect(shown("  hdfc  ")).toEqual([["Accounts", ["HDFC Current A/c"]]]);
    expect(shown("nothing like it")).toEqual([]);
  });

  it("finds words in any order", () => {
    expect(shown("rent off")).toEqual([["Ledgers", ["Office Rent"]]]);
  });
});
