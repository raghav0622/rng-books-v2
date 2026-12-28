import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as reader from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseBankDate, parseStatementRows, headingOf } from "@/core/bank/parseStatement";
import { pdfRows } from "@/core/bank/pdfRows";
import { PasswordNeeded, PdfReader, pdfPages } from "@/core/bank/pdfText";

const file = (name: string) => readFileSync(join(__dirname, "files", name));
const pages = (name: string, password?: string) => pdfPages(reader as unknown as PdfReader, new Uint8Array(file(name)).buffer, password);
const day = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const bare = (text: string) => text.replace(/\s+/g, "");

type Row = { date: string; type: "CR" | "DR"; amount: number; balance: number; text: string };
/** What the made-up statements really hold. */
const truth: Row[] = JSON.parse(file("statement-lines.json").toString("utf8"));

describe("a bank statement as PDF", () => {
  // Each lays its table out in another way: see the notes in core/bank/pdfRows.ts.
  it.each(["statement-hdfc.pdf", "statement-sbi.pdf", "statement-icici.pdf", "statement-kotak.pdf", "statement-iob.pdf"])(
    "%s: every line, with its date, side, amount, balance and whole narration",
    async (name) => {
      const { lines, skipped } = parseStatementRows(pdfRows(await pages(name)));
      expect(skipped).toEqual([]);
      expect(lines.map((line) => [day(line.date), line.type, line.amount, line.balance])).toEqual(
        truth.map((row) => [row.date, row.type, row.amount, row.balance])
      );
      lines.forEach((line, i) => expect(bare(line.description)).toContain(bare(truth[i].text)));
    }
  );

  it("does not mix page headings and footers into the narration", async () => {
    for (const name of ["statement-hdfc.pdf", "statement-sbi.pdf", "statement-icici.pdf", "statement-iob.pdf"]) {
      const { lines } = parseStatementRows(pdfRows(await pages(name)));
      const all = lines.map((line) => line.description).join(" ");
      expect(all).not.toMatch(/Page|Regd|computer generated|earmarked|KAHIN|SUMMARY|Legends|Statement/i);
    }
  });

  it("joins a word that was cut at the end of a line, and keeps the space where one was", async () => {
    const hdfc = parseStatementRows(pdfRows(await pages("statement-hdfc.pdf"))).lines;
    expect(hdfc[0].description).toBe("UPI/DR/433411000001/VERMA KIRANA/SBIN/vermakirana@ok/Payment");
    const icici = parseStatementRows(pdfRows(await pages("statement-icici.pdf"))).lines;
    expect(icici[1].description).toMatch(/PUBLIC SCHOOL-NETBANK/);
  });

  it("asks for the password of a locked file, and says when it is wrong", async () => {
    await expect(pages("statement-locked.pdf")).rejects.toMatchObject({ wrong: false });
    const wrong = await pages("statement-locked.pdf", "nope").catch((error) => error);
    expect(wrong).toBeInstanceOf(PasswordNeeded);
    expect(wrong.wrong).toBe(true);
    const { lines } = parseStatementRows(pdfRows(await pages("statement-locked.pdf", "ASHA1234")));
    expect(lines).toHaveLength(truth.length);
  });

  it("says when the PDF is only a picture or holds no statement", async () => {
    const scan = await pages("statement-scan.pdf");
    expect(() => pdfRows(scan)).toThrow(/picture/);
    const letter = [{ width: 595, pieces: [{ text: "Dear Sir, your balance is 5,000.00", x: 40, y: 50, w: 180, size: 10 }] }];
    expect(() => pdfRows(letter)).toThrow(/No statement table/);
  });
});

describe("words and dates only PDFs have", () => {
  it("knows one column for money in and out", () => {
    expect(headingOf("Withdrawal (Dr)/ Deposit (Cr)")).toBe("amount");
    expect(headingOf("Amount (Dr/Cr)")).toBe("amount");
    expect(headingOf("Debit / Credit")).toBe("side");
    expect(headingOf("Withdrawal Amount (INR )")).toBe("out");
  });

  it("reads the first of two dates", () => {
    expect(parseBankDate("03-May-26 (03-May- 26)")).toEqual(new Date(2026, 4, 3));
    expect(parseBankDate("1 Apr 2026")).toEqual(new Date(2026, 3, 1));
  });

  it("takes a dash for an empty cell and leaves the totals under the table out", () => {
    const { lines, skipped } = parseStatementRows([
      ["Date", "Particulars", "Debit", "Credit", "Balance"],
      ["01/04/2026", "Opening balance", "-", "-", "500.00"],
      ["02/04/2026", "A", "-", "100.00", "600.00"],
      ["385,000.45", "24", "98,000.00", "2,10,000.00", "5,08,100.85"],
      ["5000.00", "", "1.00", "", ""],
    ]);
    expect(lines.map((line) => [line.type, line.amount])).toEqual([["CR", 100]]);
    expect(skipped).toEqual([]);
  });
});
