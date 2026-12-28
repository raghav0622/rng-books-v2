import dayjs from "dayjs";
import { type Run, cleanWords, lineCount, shorten, textWidth, wrapRuns } from "../report-pdf/letters";
import { C, EDGE, HAIR, PAD, type R, ROUND, amount, baseIn, firstBase, putLines, putMoney, moneyWidth, rowHeight, ruleOff, strip, underline } from "../report-pdf/look";
import type { Paper } from "../report-pdf/pdfFile";
import type { Pen } from "../report-pdf/pen";
import { WIDE, paragraph, smallPaper } from "../report-pdf/smallPaper";
import { inWords } from "../utils/amountInWords";
import { type BookKind, drCr } from "../utils/drcr";
import { type Letter, standing } from "./confirmation";

export type LetterProps = {
  letter: Letter;
  kind: BookKind;
  company: string;
  pan?: string | null;
  party: string;
  address?: string;
  partyPan?: string;
  from: Date;
  asOn: Date;
  /** With the entries, not only their totals. */
  entries: boolean;
};

const long = (date: Date) => dayjs(date).format("D MMM YYYY");
const short = (date: Date) => dayjs(date).format("DD-MM-YY");
/** Running text, and what the letter is about. */
const TEXT = 9.8;
const SUBJECT = 12.5;
const ROWS = 8.8;
const HEADS = 8;

const ink = (text: string): Run => ({ text, bold: true, color: C.ink });

/** Who writes, and when. */
function letterhead(company: string, pan: string | null | undefined): R {
  const today = long(new Date());
  const size = 19;
  const names = wrapRuns([ink(company)], size, WIDE - textWidth(today, TEXT) - 24);
  const names_ = names.length * size * 1.2;
  const height = names_ + (pan ? 13 : 0) + 11;
  return strip(height, (pen, x, y, width) => {
    putLines(pen, names, x, y + size * 0.86, size);
    pen.text(today, x + width, y + size * 0.86, TEXT, { color: C.text, to: "right" });
    if (pan) pen.text(`PAN ${pan}`, x, y + names_ + 8, 9, { color: C.muted });
    // Ruled off like a total: the mark of a hand-kept ledger.
    pen.line(x, y + height - 2.4, x + width, y + height - 2.4, C.edge, EDGE);
    pen.line(x, y + height, x + width, y + height, C.edge, 0.6);
  });
}

/** The balance, large enough to be found at once. */
function balanceCard(closing: number, kind: BookKind): R {
  const [size, inside] = [21, 13];
  const about = standing(closing, kind);
  const said = closing ? `₹ ${amount(closing)} ${drCr(closing, kind)}` : `₹ ${amount(0)}`;
  const words = closing ? wrapRuns([{ text: inWords(closing), color: C.text }], TEXT, WIDE - inside * 2) : [];
  const height = 40 + (words.length ? words.length * TEXT * 1.2 + 9 : 4);
  return strip(height, (pen, x, y, width) => {
    pen.box(x, y, width, height, { fill: C.soft, edge: C.edge, thick: EDGE, round: ROUND });
    const base = y + 27;
    const wide = textWidth(said, size, true);
    pen.text(said, x + inside, base, size, { bold: true, color: C.ink });
    ruleOff(pen, x + inside + wide, wide, base + 4.5);
    pen.text(about, x + inside + wide + 12, base, 11.5, { bold: true, color: C.text });
    putLines(pen, words, x + inside, base + 11 + TEXT, TEXT);
  });
}

/** Ours to sign, and theirs to fill in and sign. */
function signatures(company: string, party: string, pan: string | undefined): R {
  const [gap, inside, line] = [12, 11, 21];
  const wide = (WIDE - gap) / 2;
  const [ours, theirs] = [`For ${company}`, `Confirmed by ${party}`].map((text) => wrapRuns([ink(text)], TEXT, wide - inside * 2));
  const blanks = 13 + theirs.length * TEXT * 1.2;
  const height = blanks + line * 3 + 58;
  const sign = (pen: Pen, words: string, x: number, y: number) => {
    pen.line(x + inside, y + height - 21, x + wide - inside, y + height - 21, C.faint, 0.75);
    pen.text(words, x + inside, y + height - 10, 8.6, { color: C.muted });
  };
  return strip(height, (pen, x, y) => {
    const right = x + wide + gap;
    [x, right].forEach((left) => pen.box(left, y, wide, height, { edge: C.edge, thick: EDGE, round: ROUND }));
    putLines(pen, ours, x + inside, y + 9 + TEXT, TEXT);
    putLines(pen, theirs, right + inside, y + 9 + TEXT, TEXT);
    ([["Our balance", ""], ["PAN", pan], ["Date", ""]] as const).forEach(([label, value], i) => {
      const base = y + blanks + line * (i + 1) - 4;
      pen.text(label, right + inside, base, 8.8, { color: C.muted });
      if (value) pen.text(value, right + inside + 62, base, TEXT, { bold: true, color: C.ink });
      else pen.line(right + inside + 62, base + 2, right + wide - inside, base + 2, C.faint, 0.75);
    });
    sign(pen, "Signature", x, y);
    sign(pen, "Signature and stamp", right, y);
  });
}

/** The party's account, for it to compare with its own books. */
function account({ letter, kind, from, asOn, entries }: LetterProps) {
  const lines = entries ? letter.lines : [];
  const most = (values: number[]) => Math.max(38, ...values.map((value) => textWidth(amount(value), ROWS, true))) + 12;
  const wide = {
    dr: most([letter.dr, ...lines.map((line) => line.dr)]),
    cr: most([letter.cr, ...lines.map((line) => line.cr)]),
    balance: Math.max(46, ...[letter.opening, letter.closing, ...lines.map((line) => line.balance)].map((value) => moneyWidth(value, ROWS, true))) + 12,
  };
  const at = { words: PAD + textWidth("30-12-26", ROWS) + 10, dr: WIDE - PAD - wide.balance - wide.cr, cr: WIDE - PAD - wide.balance, balance: WIDE - PAD };
  const room = at.dr - wide.dr - at.words;
  const balance = (pen: Pen, value: number, x: number, base: number, color: string) => {
    if (value) putMoney(pen, value, drCr(value, kind), x + at.balance, base, ROWS, { bold: true, color });
    else pen.text(amount(0), x + at.balance, base, ROWS, { bold: true, color, to: "right" });
  };

  const headHeight = HEADS * 1.9;
  const head = strip(
    headHeight,
    (pen, x, y, width) => {
      const base = baseIn(y, headHeight, HEADS);
      const look = { bold: true, color: C.text };
      pen.box(x, y, width, headHeight, { fill: C.soft });
      pen.text("Date", x + PAD, base, HEADS, look);
      pen.text("Particulars", x + at.words, base, HEADS, look);
      ([["Dr ₹", at.dr], ["Cr ₹", at.cr], ["Balance ₹", at.balance]] as const).forEach(([text, right]) => pen.text(text, x + right, base, HEADS, { ...look, to: "right" }));
      pen.line(x, y + headHeight, x + width, y + headHeight, C.edge, HAIR);
    },
    { box: true }
  );
  const row = (date: Date, text: string, dr: number, cr: number, value: number): R => {
    const said = wrapRuns([{ text: cleanWords(text), color: C.text }], ROWS, room);
    const height = rowHeight(said.length, ROWS) + 1;
    return strip(
      height,
      (pen, x, y, width) => {
        const base = firstBase(y + 0.5, ROWS);
        pen.text(short(date), x + PAD, base, ROWS, { color: C.text });
        putLines(pen, said, x + at.words, base, ROWS);
        if (dr) pen.text(amount(dr), x + at.dr, base, ROWS, { color: C.text, to: "right" });
        if (cr) pen.text(amount(cr), x + at.cr, base, ROWS, { color: C.text, to: "right" });
        balance(pen, value, x, base, C.ink);
        underline(pen, x, y + height, width);
      },
      { head, box: true }
    );
  };
  const foot = strip(
    ROWS * 2.3,
    (pen, x, y, width) => {
      const base = y + ROWS * 1.35;
      const look = { bold: true, color: C.ink };
      pen.line(x, y, x + width, y, C.edge, 0.6);
      pen.text(short(asOn), x + PAD, base, ROWS, look);
      pen.text("Closing balance", x + at.words, base, ROWS, look);
      pen.text(amount(letter.dr), x + at.dr, base, ROWS, { ...look, to: "right" });
      pen.text(amount(letter.cr), x + at.cr, base, ROWS, { ...look, to: "right" });
      balance(pen, letter.closing, x, base, C.ink);
      ruleOff(pen, x + at.balance, letter.closing ? moneyWidth(letter.closing, ROWS, true) : textWidth(amount(0), ROWS, true), base + 2.4);
    },
    { box: true }
  );
  const heading = (words: string) => paragraph([ink(shorten(words, SUBJECT, WIDE, true))], SUBJECT, { above: 6 });
  return {
    title: heading(`Your account from ${long(from)} to ${long(asOn)}`),
    again: heading("Your account, continued"),
    rows: [row(from, "Opening balance", 0, 0, letter.opening), ...lines.map((line) => row(line.date, line.text, line.dr, line.cr, line.balance))],
    foot,
  };
}

/** A balance confirmation for the party to check, sign and send back, with its account below. */
export function letterPaper(props: LetterProps): Paper {
  const { letter, kind, asOn } = props;
  const [company, party] = [props.company, props.party].map(cleanWords);
  const address = (props.address ?? "").split("\n").map(cleanWords).filter(Boolean);
  const say = (text: string, above: number, width?: number) => paragraph([{ text }], TEXT, { above, width });
  const name = paragraph([ink(party)], SUBJECT, { width: WIDE * 0.7 });
  return smallPaper({
    title: `Balance confirmation ${party}`,
    author: company,
    note: "Made with RNG Books. Dr: you owe us. Cr: we owe you.",
    gap: 8,
    sections: [
      {
        keep: true,
        rows: [
          strip(6, null),
          letterhead(company, props.pan),
          paragraph([{ text: "To", color: C.muted }], TEXT, { above: 13 }),
          name,
          ...address.map((line) => say(line, 0, WIDE * 0.6)),
          paragraph([ink(`Confirmation of balance on ${long(asOn)}`)], SUBJECT, { above: 15 }),
          say(`In our books your account had this balance on ${long(asOn)}:`, 1),
          strip(6, null),
          balanceCard(letter.closing, kind),
          say("Please compare it with your books, fill in and sign the part on the right, and send a copy back to us. If your balance is different, please send us our account in your books.", 9),
          strip(9, null),
          signatures(company, party, props.partyPan ? cleanWords(props.partyPan) : undefined),
        ],
      },
      account(props),
    ],
  });
}
