import { fireDateString } from "@/schema-utils";
import { type BookKind, drCr } from "../utils/drcr";
import { byName } from "../utils/sortOrder";
import type { Book } from "../voucher/_schema";
import type { Report } from "./config";
import { textWidth, wrapRuns } from "./letters";
import { C, COLUMN, PAD, type R, type S, SIZE, SMALL, baseIn, entryCount, firstBase, ground, moneyWidth, partTitle, putLines, putMoney, rowHeight, sideColor, strip, underline } from "./look";
import type { Part } from "./pages";

/** The largest that a list of balances is made where its page has room. */
const LARGEST = 1.35;

/** What every book stood at on the last day: each group a card with its books. */
function groupCards(report: Report, books: Book[], kind: BookKind, scale: number): S[] {
  const size = SIZE * scale;
  const small = SMALL * scale;
  const groups = new Map<string, Book[]>();
  books.forEach((book) => {
    const name = report.groupName(book);
    groups.set(name, [...(groups.get(name) ?? []), book]);
  });
  return Array.from(groups, ([name, own]) => ({ name, own }))
    .sort(byName)
    .map(({ name, own }): S => {
      const sum = own.reduce((total, book) => total + book.balance, 0);
      const height = size * 1.95;
      const heading = (goesOn: boolean): R =>
        strip(
          height,
          (pen, x, y) => {
            const base = baseIn(y, height, size * 1.08);
            ground(pen, report.colourOf(own[0]), x, y, COLUMN, height);
            pen.text(goesOn ? name + ", continued" : name, x + PAD, base, size * 1.08, { bold: true, color: C.ink });
            if (!goesOn) putMoney(pen, sum, drCr(sum, kind), x + COLUMN - PAD, base, size * 1.08, { bold: true, color: C.ink });
            pen.line(x, y + height, x + COLUMN, y + height, C.edge, 0.6);
          },
          { box: true }
        );
      const rows = own.map((book, i): R => {
        const count = entryCount(book.transactionCount ?? book.transactions?.length ?? 0);
        const words = wrapRuns([{ text: book.name, color: C.ink }], size, COLUMN - PAD * 2 - moneyWidth(book.balance, size, true) - textWidth(count, small) - size * 1.6);
        const h = rowHeight(words.length, size);
        return strip(
          h,
          (pen, x, y) => {
            const base = firstBase(y, size);
            putLines(pen, words, x + PAD, base, size);
            pen.text(count, x + COLUMN - PAD - moneyWidth(book.balance, size, true) - size * 0.9, base, small, { color: C.muted, to: "right" });
            putMoney(pen, book.balance, drCr(book.balance, kind), x + COLUMN - PAD, base, size, { bold: true, color: sideColor(book.balance) });
            if (i < own.length - 1) underline(pen, x, y + h, COLUMN);
          },
          { box: true, mark: { id: "book-" + book.id, name: book.name, under: kind + "s" } }
        );
      });
      return { title: heading(false), again: heading(true), rows, keep: true };
    });
}

export function balanceParts(report: Report, accounts: Book[], ledgers: Book[], newPage: boolean): Part[] {
  const day = "balances on " + fireDateString(report.fy.fyEnd);
  const list = (books: Book[], kind: BookKind, title: string, scale: number): Part[] =>
    books.length
      ? [{ columns: 2, gap: 8, heading: { title: partTitle({ id: kind + "s", title, note: day, right: `${books.length} ${books.length === 1 ? "book" : "books"}`, size: 14 * Math.min(scale, 1.2) }) }, sections: groupCards(report, books, kind, scale) }]
      : [];
  return accounts.length || ledgers.length
    ? [{ newPage, fit: { least: 0.92, most: LARGEST, make: (scale) => [...list(accounts, "account", "Accounts", scale), ...list(ledgers, "ledger", "Ledgers", scale)] } }]
    : [];
}
