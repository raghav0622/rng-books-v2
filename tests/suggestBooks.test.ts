import { describe, expect, it } from "vitest";
import type { BankLine } from "@/core/bank/parseStatement";
import { Example, examplesFrom, suggestBooks } from "@/core/bank/suggestBooks";

const line = (id: string, type: "CR" | "DR", amount: number, description: string): BankLine => ({
  id,
  type,
  amount,
  description,
  date: new Date(2026, 11, 5),
});
const was = (book: string, type: "CR" | "DR", amount: number, text: string): Example => ({ book, type, amount, text });

const books = [
  { id: "gupta", name: "Gupta Ji" },
  { id: "rent", name: "Office Rent" },
  { id: "elec", name: "Electricity" },
  { id: "fees", name: "Professional Fees" },
  { id: "charges", name: "Bank Charges" },
  { id: "interest", name: "Savings Interest" },
  { id: "loanint", name: "Interest on Car Loan" },
  { id: "cash", name: "Cash", cash: true },
  { id: "sip", name: "SBI Mutual Fund SIP" },
];
const pick = (lines: BankLine[], examples: Example[] = []) => suggestBooks(lines, examples, books);

describe("the other book of a bank line, from earlier entries", () => {
  it("takes the book a UPI name was put in before", () => {
    const found = pick(
      [line("1", "DR", 640, "UPI/DR/433412345678/VERMA KIRANA/SBIN/vermakirana@ok/Payment")],
      [
        was("elec", "DR", 900, "UPI/DR/433499995678/JVVNL BILL/HDFC/jvvnl@ybl/Payment"),
        was("gupta", "DR", 1200, "UPI/DR/433455555678/VERMA KIRANA/SBIN/vermakirana@ok/Payment"),
        was("gupta", "DR", 800, "UPI/DR/433466665678/VERMA KIRANA/SBIN/vermakirana@ok/Payment"),
      ]
    );
    expect(found["1"]).toEqual({ book: "gupta", from: "past", times: 2 });
  });

  it("does not guess from words that stand on every line", () => {
    const found = pick(
      [line("1", "DR", 777, "UPI/DR/433412345678/NAYA NAAM/HDFC/nayanaam@ybl/Payment")],
      [
        was("elec", "DR", 900, "UPI/DR/433499995678/JVVNL BILL/HDFC/jvvnl@ybl/Payment"),
        was("elec", "DR", 950, "UPI/DR/433499995679/JVVNL BILL/HDFC/jvvnl@ybl/Payment"),
      ]
    );
    expect(found["1"]).toBeUndefined();
  });

  it("knows a loan or phone number that came before", () => {
    const found = pick(
      [line("1", "DR", 5000, "ACH D- HDFCLTD-600512349")],
      [was("sip", "DR", 7000, "ACH D- HDFCLTD-600512349")]
    );
    expect(found["1"]).toEqual({ book: "sip", from: "past", times: 1 });
  });

  it("stays silent when the same words went to two books equally often", () => {
    const found = pick(
      [line("1", "DR", 640, "UPI/RAMESH TRADERS")],
      [was("gupta", "DR", 1, "UPI/RAMESH TRADERS"), was("elec", "DR", 1, "UPI/RAMESH TRADERS")]
    );
    expect(found["1"]).toBeUndefined();
  });

  it("prefers the side it was used on: money in and money out may go to different books", () => {
    const examples = [
      was("fees", "CR", 5000, "NEFT CR ACME LTD"),
      was("rent", "DR", 5000, "NEFT DR ACME LTD"),
    ];
    expect(pick([line("1", "CR", 1, "NEFT ACME LTD")], examples)["1"].book).toBe("fees");
    expect(pick([line("1", "DR", 1, "NEFT ACME LTD")], examples)["1"].book).toBe("rent");
  });
});

describe("the other book when nothing like it came before", () => {
  it("finds the name of a book in the narration", () => {
    expect(pick([line("1", "DR", 10, "UPI/433412345678/GUPTA JI/PNB")])["1"]).toEqual({ book: "gupta", from: "name", times: 0 });
    expect(pick([line("1", "DR", 10, "ELECTRICITY BILL JVVNL")])["1"].book).toBe("elec");
  });

  it("does not take one party for another because both are builders", () => {
    const parties = [{ id: "rathi", name: "Rathi Builders" }];
    expect(suggestBooks([line("1", "CR", 55000, "NEFT CR-ACME BUILDERS PRIVATE LIMITED-DRAWINGS")], [], parties)["1"]).toBeUndefined();
    expect(suggestBooks([line("1", "CR", 55000, "NEFT CR-RATHI BLDRS-DRAWINGS")], [], parties)["1"].book).toBe("rathi");
  });

  it("knows a cash withdrawal, bank charges and savings interest", () => {
    const found = pick([
      line("1", "DR", 5000, "ATW-512967XXXXXX1234-SRI GANGANAGAR"),
      line("2", "DR", 17.7, "SMS CHGS JUL-SEP 26 INCL GST"),
      line("3", "CR", 412, "INT.PD:01-07-2026 TO 30-09-2026"),
      line("4", "CR", 900, "CASH DEPOSIT BY SELF"),
    ]);
    expect(found).toEqual({
      "1": { book: "cash", from: "words", times: 0 },
      "2": { book: "charges", from: "words", times: 0 },
      "3": { book: "interest", from: "words", times: 0 },
      "4": { book: "cash", from: "words", times: 0 },
    });
  });

  it("uses an amount that always went to one book", () => {
    const examples = [was("rent", "DR", 42000, "x"), was("rent", "DR", 42000, "y"), was("elec", "DR", 900, "z")];
    expect(pick([line("1", "DR", 42000, "NEFT UTR SBINR52026")], examples)["1"]).toEqual({ book: "rent", from: "amount", times: 2 });
    // Once is chance, and money in is another matter.
    expect(pick([line("1", "DR", 900, "NEFT UTR")], examples)["1"]).toBeUndefined();
    expect(pick([line("1", "CR", 42000, "NEFT UTR")], examples)["1"]).toBeUndefined();
  });

  it("does not take an everyday amount for a sign of its book", () => {
    // Petrol for 640 twice, between fills of any amount: a shop's 640 is not petrol.
    const examples = [640, 500, 1200, 640, 900].map((amount) => was("fuel", "DR", amount, "petrol"));
    const all = [...books, { id: "fuel", name: "Petrol" }];
    expect(suggestBooks([line("1", "DR", 640, "UPI/DR/433411000001/VERMA KIRANA/SBIN")], examples, all)).toEqual({});
  });

  it("offers only books that can take an entry", () => {
    expect(pick([line("1", "DR", 1, "UPI/OLD BOOK")], [was("gone", "DR", 1, "UPI/OLD BOOK")])["1"]).toBeUndefined();
  });
});

it("copies a pick made for one line to the other lines like it", () => {
  const lines = [line("1", "DR", 100, "UPI/NAYA STORE/ybl"), line("2", "DR", 250, "UPI/NAYA STORE/ybl"), line("3", "DR", 9, "UPI/KOI AUR/ybl")];
  const found = suggestBooks(lines, [], books, { "1": "elec" });
  expect(found["2"]).toEqual({ book: "elec", from: "picked", times: 1 });
  expect(found["3"]).toBeUndefined();
});

it("learns from the entries of a book, whichever side it stands on, and not from its opening line", () => {
  const rows = [
    { id: "a", primaryBook: "bank", secondaryBook: "gupta", type: "DR" as const, amount: 100, particular: "UPI/GUPTA", reference: "4334", transacionCategory: "simple" },
    { id: "b", primaryBook: "elec", secondaryBook: "bank", type: "DR" as const, amount: 900, particular: null, transacionCategory: "simple" },
    { id: "c", primaryBook: "bank", type: "CR" as const, amount: 5, particular: "Opening Balance", transacionCategory: "open" },
  ];
  expect(examplesFrom(rows, "bank")).toEqual([
    { text: "UPI/GUPTA 4334", type: "DR", amount: 100, book: "gupta" },
    { text: "", type: "DR", amount: 900, book: "elec" },
  ]);
});
