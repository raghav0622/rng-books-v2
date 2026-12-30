import type { AccountTransfer } from "../book/accountTransfers";
import type { Report } from "./config";
import { dateWidth, entryText, putEntryText, shortDate, sizesOf } from "./entryText";
import { textWidth } from "./letters";
import { C, COLUMN, HAIR, LEADING, PAD, type R, SMALL, amount, baseIn, entryCount, firstBase, partTitle, ruleOff, strip, underline } from "./look";
import type { Part } from "./pages";

/** Money moved between the accounts: each entry as a couple, the account that got it and under it the one it left. */
export function transferParts(report: Report, transfers: AccountTransfer[], id: string, scale = 1): Part[] {
  if (!transfers.length) return [];
  const sizes = sizesOf(scale);
  const { size, small } = sizes;
  const nameOf = (book: string) => report.names.get(book) ?? "—";
  const total = transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
  const amounts = Math.max(30, textWidth(amount(total), size, true)) + 8;
  const words = PAD + textWidth(String(transfers.length), small) + 6 + dateWidth(size);
  const at = { date: words - dateWidth(size), words, cr: COLUMN - PAD - amounts, dr: COLUMN - PAD };
  /** "To" and the account the money left are set in under the one that got it. */
  const SET_IN = 9;

  const headHeight = small * 1.65;
  const head = strip(
    headHeight,
    (pen, x, y) => {
      const base = baseIn(y, headHeight, small);
      const look = { bold: true, color: C.text };
      pen.box(x, y, COLUMN, headHeight, { fill: C.soft });
      pen.text("#", x + PAD, base, small, look);
      pen.text("Date", x + at.date, base, small, look);
      pen.text("Particulars", x + at.words, base, small, look);
      pen.text("Cr ₹", x + at.cr, base, small, { ...look, to: "right" });
      pen.text("Dr ₹", x + at.dr, base, small, { ...look, to: "right" });
      pen.line(x, y + headHeight, x + COLUMN, y + headHeight, C.edge, HAIR);
    },
    { box: true }
  );
  const rows = transfers.map((transfer, index): R => {
    // A journal entry: the account that got the money (Dr), then "To" the one it left (Cr).
    const got = (narration: string) => entryText([{ text: nameOf(transfer.to), bold: true, color: C.ink }], narration, sizes, { room: at.dr - amounts - at.words });
    // The first line has the most room, so the narration stands there; one too long for it goes under the couple.
    const whole = got(transfer.narration);
    const long = whole.note.length > 0;
    const dr = long ? got("") : whole;
    const cr = entryText([{ text: "To ", color: C.muted }, { text: nameOf(transfer.from), bold: true, color: C.ink }], long ? transfer.narration : "", sizes, {
      room: at.cr - amounts - at.words - SET_IN,
      below: at.dr - at.words - SET_IN,
    });
    const second = dr.main.length * size * LEADING;
    const height = second + cr.height;
    return strip(
      height,
      (pen, x, y) => {
        const base = firstBase(y, size);
        pen.text(String(index + 1), x + PAD, base, small, { color: C.muted });
        pen.text(shortDate(transfer.date), x + at.date, base, size, { color: C.text });
        putEntryText(pen, dr, x + at.words, base, sizes);
        pen.text(amount(transfer.amount), x + at.dr, base, size, { bold: true, color: C.green, to: "right" });
        putEntryText(pen, cr, x + at.words + SET_IN, base + second, sizes);
        pen.text(amount(transfer.amount), x + at.cr, base + second, size, { bold: true, color: C.red, to: "right" });
        underline(pen, x, y + height, COLUMN);
      },
      { head, box: true }
    );
  });
  const line = size * 1.4;
  const foot = strip(
    line * 2 + 7,
    (pen, x, y) => {
      const look = { bold: true, color: C.ink };
      const base = y + 2.5 + size * 0.9;
      pen.line(x, y, x + COLUMN, y, C.edge, 0.6);
      pen.text("Total", x + PAD, base, size, look);
      pen.text(amount(total), x + at.cr, base, size, { ...look, to: "right" });
      pen.text(amount(total), x + at.dr, base, size, { ...look, to: "right" });
      pen.text("Net balance (Dr less Cr)", x + PAD, base + line, size, look);
      pen.text(amount(0), x + at.dr, base + line, size, { ...look, to: "right" });
      ruleOff(pen, x + at.dr, textWidth(amount(0), size, true), base + line + 2.4);
    },
    { box: true }
  );
  const title = "Account to account";
  return [
    {
      columns: 2,
      heading: {
        title: partTitle({ id, title, note: "money moved between your own accounts", right: entryCount(transfers.length), size: 13 }),
        again: partTitle({ title, note: "continued", size: SMALL * 1.3 }),
      },
      sections: [{ rows, foot, keep: transfers.length < 6 }],
    },
  ];
}
