import dayjs from "dayjs";
import { type Run, cleanWords, textWidth, wrapRuns } from "../report-pdf/letters";
import { C, EDGE, HAIR, PAD, type R, type S, amount, baseIn, firstBase, moneyWidth, putLines, putMoney, rowHeight, ruleOff, strip, underline } from "../report-pdf/look";
import type { Paper } from "../report-pdf/pdfFile";
import { WIDE, smallPaper } from "../report-pdf/smallPaper";
import { type Brs, brsParts } from "./brs";

const SIZE = 8.8;
const LARGE = 9.8;

const side = (value: number) => (value < 0 ? "Cr" : "Dr");
const signed = (value: number) => `${value < 0 ? "−" : "+"} ${amount(value)}`;
const colorOf = (value: number) => (value < 0 ? C.red : C.green);
const ink = (text: string): Run => ({ text, bold: true, color: C.ink });

type Verdict = { text: string; color: string } | null;
/** Whose account, on which day, and whether it comes out even. */
function heading(company: string, about: string, verdict: Verdict): R {
  const size = 18;
  const beside = Math.max(textWidth("Amounts in ₹", SIZE), verdict ? textWidth(verdict.text, 12, true) : 0) + 20;
  const names = wrapRuns([ink(company)], size, WIDE - beside);
  const abouts = wrapRuns([{ text: about, color: C.text }], 11, WIDE - beside);
  const top = names.length * size * 1.2;
  const height = top + abouts.length * 13.2 + 11;
  return strip(height + 4, (pen, x, y, width) => {
    putLines(pen, names, x, y + size * 0.86, size);
    putLines(pen, abouts, x, y + top + 9, 11);
    if (verdict) pen.text(verdict.text, x + width, y + size * 0.86, 12, { bold: true, color: verdict.color, to: "right" });
    pen.text("Amounts in ₹", x + width, y + top + 9, SIZE, { color: C.muted, to: "right" });
    pen.line(x, y + height - 2.4, x + width, y + height - 2.4, C.edge, EDGE);
    pen.line(x, y + height, x + width, y + height, C.edge, 0.6);
  });
}

/** A balance, at the start and at the end. */
function balance(label: string, value: number, last: boolean): R {
  const height = LARGE * 2.1;
  return strip(
    height,
    (pen, x, y, width) => {
      const base = baseIn(y, height, LARGE);
      pen.box(x, y, width, height, { fill: C.soft });
      pen.text(label, x + PAD, base, LARGE, { bold: true, color: C.ink });
      putMoney(pen, value, side(value), x + width - PAD, base, LARGE, { bold: true, color: colorOf(value) });
      if (last) ruleOff(pen, x + width - PAD, moneyWidth(value, LARGE, true), base + 2.4);
      else pen.line(x, y + height, x + width, y + height, C.line, HAIR);
    },
    { box: true }
  );
}

/** From the books' balance to the bank's, with every entry that makes the difference. */
export function brsPaper({ brs, account, company }: { brs: Brs; account: string; company: string }): Paper {
  const day = dayjs(brs.asOn).format("D MMM YYYY");
  const parts = brsParts(brs);
  const totals = Math.max(...parts.map((part) => textWidth(signed(part.total), LARGE, true)), 60) + 14;
  const verdict: Verdict = brs.unexplained === null ? null : brs.unexplained ? { text: `₹ ${amount(brs.unexplained)} not explained`, color: C.red } : { text: "Reconciled", color: C.green };

  const cards = parts.map((part): S => {
    const said = (value: number) => (part.bothWays ? signed(value) : amount(value));
    const amounts = Math.max(...part.items.map((item) => textWidth(said(item.amount), SIZE))) + 14;
    const dates = textWidth("30-12-26", SIZE) + 10;
    const height = LARGE * 1.95;
    const title = (goesOn: boolean) =>
      strip(
        height,
        (pen, x, y, width) => {
          const base = baseIn(y, height, LARGE);
          pen.text(goesOn ? `${part.title}, continued` : part.title, x + PAD, base, LARGE, { bold: true, color: C.ink });
          if (!goesOn) pen.text(signed(part.total), x + width - PAD, base, LARGE, { bold: true, color: colorOf(part.total), to: "right" });
          pen.line(x, y + height, x + width, y + height, C.edge, HAIR);
        },
        { box: true }
      );
    return {
      title: title(false),
      again: title(true),
      rows: part.items.map((item, i) => {
        // Each line's amount stands left of the sums, as in a hand-kept ledger.
        const words = wrapRuns([{ text: cleanWords(item.text), color: C.text }], SIZE, WIDE - PAD * 2 - dates - amounts - totals);
        const h = rowHeight(words.length, SIZE) + 0.6;
        return strip(
          h,
          (pen, x, y, width) => {
            const base = firstBase(y + 0.3, SIZE);
            pen.text(dayjs(item.date).format("DD-MM-YY"), x + PAD, base, SIZE, { color: C.muted });
            putLines(pen, words, x + PAD + dates, base, SIZE);
            pen.text(said(item.amount), x + width - PAD - totals, base, SIZE, { color: C.text, to: "right" });
            if (i < part.items.length - 1) underline(pen, x, y + h, width);
          },
          { box: true }
        );
      }),
    };
  });

  return smallPaper({
    title: `Bank reconciliation ${account}`,
    author: company,
    note: "Made with RNG Books. Dr: money in the bank as per the books.",
    gap: 7,
    sections: [
      { keep: true, rows: [strip(6, null), heading(cleanWords(company), `Bank reconciliation of ${cleanWords(account)} on ${day}`, verdict)] },
      { keep: true, rows: [balance("Balance as per books", brs.bookBalance, false)] },
      ...cards,
      { keep: true, rows: [balance("Balance as per bank, worked out", brs.workedOut, brs.bankBalance === null), ...(brs.bankBalance === null ? [] : [balance("Balance on the bank statement", brs.bankBalance, true)])] },
    ],
  });
}
