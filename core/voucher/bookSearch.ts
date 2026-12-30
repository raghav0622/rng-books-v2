import { type BookKind, kindOfRecord } from "../utils/drcr";

/** Accents and capitals make no difference. */
const plain = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const NEW_WORD = /[\s\-/().,&'"+_:]/;

/** Somewhere in the text a word begins with it. */
function beginsWord(text: string, start: string) {
  for (let at = text.indexOf(start); at >= 0; at = text.indexOf(start, at + 1)) if (!at || NEW_WORD.test(text[at - 1])) return true;
  return false;
}

const INSIDE = 3;

/**
 * How well a name answers what is typed: 0 it begins with it, 1 a word in it
 * does, 2 each typed word begins one of its words, 3 it is only somewhere in it.
 */
export function nameRank(name: string, typed: string) {
  const text = plain(name);
  const start = plain(typed);
  if (text.startsWith(start)) return 0;
  if (beginsWord(text, start)) return 1;
  return start.split(/\s+/).every((word) => beginsWord(text, word)) ? 2 : INSIDE;
}

const SHELF: Record<BookKind, string> = { account: "Accounts", ledger: "Ledgers" };

/**
 * The books with all that is typed in their name, best first, and the heading
 * each stands under. The start of a word counts before letters inside one:
 * "rent" is Office Rent, and only then HDFC Current A/c.
 */
export function searchBooks<B extends { name: string; recordType: string }>(books: B[], typed: string): { found: B[]; shelfOf: (book: B) => string } {
  const kindOf = (book: B) => kindOfRecord(book.recordType);
  const words = plain(typed).split(/\s+/).filter(Boolean);
  if (!words.length) return { found: books, shelfOf: (book) => SHELF[kindOf(book)] };

  const ranks = new Map<B, number>();
  const best: Record<BookKind, number> = { account: INSIDE, ledger: INSIDE };
  for (const book of books) {
    const name = plain(book.name);
    if (!words.every((word) => name.includes(word))) continue;
    const rank = nameRank(book.name, typed);
    ranks.set(book, rank);
    best[kindOf(book)] = Math.min(best[kindOf(book)], rank);
  }
  /** Those that come last, but only when there is something better. */
  const last = (book: B) => ranks.get(book) === INSIDE && Math.min(best.account, best.ledger) < INSIDE;
  const first: BookKind = best.ledger < best.account ? "ledger" : "account";
  const place = (book: B) => (last(book) ? 100 : 0) + (kindOf(book) === first ? 0 : 10) + ranks.get(book)!;
  return {
    found: Array.from(ranks.keys()).sort((a, b) => place(a) - place(b)),
    shelfOf: (book) => (last(book) ? `Others with “${typed.trim()}”` : SHELF[kindOf(book)]),
  };
}
