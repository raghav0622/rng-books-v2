"use client";

import { APIError } from "@/rng-resource";
import { fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { flashBooks } from "../../book/flash";
import { useFYWatch } from "../../state";
import { addLines } from "../../utils/emptyLines";
import { alphabetical } from "../../utils/sortOrder";
import { useYearContext } from "../../year/context";
import type { BookEntry, Voucher } from "../_schema";
import { booksOfEntries } from "../bulkDelete";
import { pastNarrations } from "../keyboardEntry";
import { lastEntryBookId, recentDate, rememberBook, rememberDate } from "../lastBook";
import {
  type Above, type FullLine, IN_BOOKS, type LineBox, type ManyLine,
  balancesAfter, changeLine, entriesOf, fillDown, isUsed, newLine, problemsOf, removeLine, repeatsIn, sumUp, warningOf, withRoom,
} from "../manyEntries";
import { keepLines, keptLines } from "../manyStore";
import type { EntryBook } from "./useEntryForm";

export type ManyProps = {
  /** All entries are of this book. Null: every line says its own. */
  bookId: string | null;
  /** `unsaved`: so many lines are kept for the next time. */
  onClose: (unsaved: number) => void;
  onSaved: (made: Voucher[]) => void;
};
export type Wrong = { at: number; key: string; box: LineBox; text: string };
const BOXES: LineBox[] = ["date", "amount", "book", "linked"];

/** What the form for many entries knows and does; phones and wide screens only draw it differently. */
export function useManyEntries({ bookId, onClose, onSaved }: ManyProps, least: number) {
  const fy = useFYWatch();
  const { mutate, ensureBookEntries, hasEntries, snapshotFy } = useYearContext();
  const [year] = useState(() => ({ name: fy.name, fyStart: fireDate(fy.fyStart), fyEnd: fireDate(fy.fyEnd) }));
  const books = useMemo(() => [...alphabetical(fy.accounts), ...alphabetical(fy.ledgers)] as EntryBook[], [fy.accounts, fy.ledgers]);
  const byId = useMemo(() => new Map(books.map((book) => [book.id, book])), [books]);
  const findBook = (id?: string | null) => (id && byId.get(id)) || null;
  const fixed = findBook(bookId);

  const [start] = useState<Above>(() => {
    const days = [recentDate(), new Date(), year.fyStart];
    const last = lastEntryBookId(fy.id);
    return {
      date: days.find((day) => day && isWithinDays(day, year.fyStart, year.fyEnd))!,
      bookId: bookId ?? (last && findBook(last) && !findBook(last)!.locked ? last : null),
      type: "CR",
    };
  });
  const [lines, setLines] = useState<ManyLine[]>(() => withRoom(keptLines(fy.id, bookId) ?? [newLine()], least));
  /** What "Clear all" took out, until something new is typed. */
  const [cleared, setCleared] = useState<ManyLine[] | null>(null);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [repeats, setRepeats] = useState<Map<string, string>>(new Map());
  /** The repeated lines one was told of: saving again adds them. */
  const warned = useRef("");

  const saved = useRef(false);
  useEffect(() => {
    if (!saved.current) keepLines(fy.id, bookId, lines);
  }, [fy.id, bookId, lines]);

  const full = useMemo(() => fillDown(lines, start), [lines, start]);
  const totals = useMemo(() => sumUp(full), [full]);
  const known = !!fixed && hasEntries(fixed.id);
  const own = fixed ? [...fy.accounts, ...fy.ledgers].find((book) => book.id === fixed.id) : undefined;
  const balances = useMemo(
    () => (known && own ? balancesAfter(((own.transactions ?? []) as BookEntry[]).map((row) => ({ date: fireDate(row.date), prevBalance: row.prevBalance, nextBalance: row.nextBalance })), full) : new Map<string, number>()),
    [known, own, full]
  );

  // Saving needs the entries of these books; read now, it is instant then.
  const touched = Array.from(new Set(full.filter(isUsed).flatMap((line) => [line.bookId, line.linkedId]).concat(bookId))).filter((id): id is string => !!id && byId.has(id)).join();
  useEffect(() => {
    touched.split(",").forEach((id) => id && void ensureBookEntries(id).catch(() => undefined));
  }, [touched, ensureBookEntries]);

  const problems = (line: FullLine) => problemsOf(line, year, findBook);
  const firstWrong = (): Wrong | null => {
    for (let at = 0; at < full.length; at += 1) {
      const all = problems(full[at]);
      const box = BOXES.find((name) => all[name]);
      if (box) return { at, key: full[at].key, box, text: all[box]! };
    }
    return null;
  };

  const change = (key: string, next: Partial<ManyLine>) => {
    setError(null);
    setCleared(null);
    setRepeats((now) => (now.has(key) ? new Map(Array.from(now).filter(([other]) => other !== key)) : now));
    setLines((now) => changeLine(now, key, next, start, least));
  };

  /** Saves all of them at once. Gives the box that has to be put right first. */
  const save = async (): Promise<Pick<Wrong, "key" | "box"> | null> => {
    if (busy) return null;
    setTried(true);
    setError(null);
    const wrong = firstWrong();
    if (wrong) return wrong;
    const all = entriesOf(full.filter(isUsed), findBook);
    if (!all.length) {
      setError("Nothing is typed yet.");
      return { key: full[0].key, box: "amount" };
    }
    setBusy(true);
    try {
      await Promise.all(Array.from(new Set(all.map(({ entry }) => entry.primaryBook))).map(ensureBookEntries));
      const now = snapshotFy();
      const found = repeatsIn(all, (id) => ([...(now?.accounts ?? []), ...(now?.ledgers ?? [])].find((book) => book.id === id)?.transactions ?? []) as never);
      const told = warningOf(all, found);
      setRepeats(found);
      if (told && told !== warned.current) {
        warned.current = told;
        const numbers = Array.from(found.keys()).map((key) => full.findIndex((line) => line.key === key) + 1);
        const inBooks = Array.from(found.values()).every((where) => where === IN_BOOKS);
        setError(`${numbers.length === 1 ? "Line" : "Lines"} ${numbers.slice(0, 8).join(", ")}${numbers.length > 8 ? " …" : ""}: ${inBooks ? "already in the books" : "already in the books or twice in this list"}. Save again to add ${numbers.length === 1 ? "it" : "them"} anyway.`);
        return { key: Array.from(found.keys())[0], box: "amount" };
      }
      let made: Voucher[] = [];
      await mutate(
        (draft) => {
          made = all.map(({ entry }) => draft.createSimpleVoucher(entry));
        },
        { books: booksOfEntries(all.map(({ entry }) => entry)) }
      );
      saved.current = true;
      keepLines(fy.id, bookId, []);
      const last = all[all.length - 1].entry;
      rememberDate(last.date);
      rememberBook(fy.id, last.primaryBook);
      onSaved(made);
      onClose(0);
      flashBooks(booksOfEntries(all.map(({ entry }) => entry)));
    } catch (err) {
      setError(err instanceof APIError ? err.message : "The entries could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
    return null;
  };

  const wrong = tried ? firstWrong() : null;
  return {
    fy,
    ...year,
    books,
    findBook,
    fixed,
    lines,
    full,
    totals,
    balances,
    /** What the one book stands at with all of them. */
    after: fixed && totals.count ? Math.round(((fixed.balance ?? 0) + totals.CR - totals.DR) * 100) / 100 : null,
    problems: (line: FullLine): Partial<Record<LineBox, string>> => (tried ? problems(line) : line.wrongDate === undefined ? {} : { date: "Not a date" }),
    repeats,
    /** Said at the foot. */
    said: wrong ? `Line ${wrong.at + 1}: ${wrong.text}` : error,
    busy,
    change,
    more: () => setLines((now) => addLines(now, 10, newLine)),
    remove: (key: string) => setLines((now) => removeLine(now, key, least)),
    cleared,
    clear: () => {
      setCleared(lines);
      setLines(withRoom([newLine()], least));
      setTried(false);
      setError(null);
      setRepeats(new Map());
    },
    bringBack: () => {
      if (cleared) setLines(cleared);
      setCleared(null);
    },
    /** Narrations used before with a book, newest first. */
    notesOf: (id: string | null) => {
      const book = id ? [...fy.accounts, ...fy.ledgers].find((row) => row.id === id) : undefined;
      return book ? pastNarrations((book.transactions ?? []) as never, book.id, 8) : [];
    },
    save,
    close: () => onClose(saved.current ? 0 : totals.count),
  };
}
export type ManyForm = ReturnType<typeof useManyEntries>;
export const dayText = (date: Date) => dayjs(date).format("DD-MM-YY");
