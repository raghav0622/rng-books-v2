"use client";

import { currency, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { useKnownCompanies } from "../../company/_api";
import { bookKind, isMoney } from "../../insights/classify";
import { useFYWatch } from "../../state";
import { alphabetical } from "../../utils/sortOrder";
import { useOtherYear, useTwinEntry } from "../../year/otherYear";
import type { BookType, SimpleVoucher, Twin } from "../_schema";
import { findDuplicate } from "../duplicates";
import { effectOn } from "../effect";
import { lastEntryBookId } from "../lastBook";
import { TwinBook, bookFor, lastTwin, saveTwin, typeThere } from "../twin";
import type { EntryBook } from "./useEntryForm";

type Groups = Parameters<typeof bookKind>[1];
type Pair = { book: EntryBook | null; linked: EntryBook | null };

const kindOf = (book: EntryBook, groups: Groups) => bookKind({ name: book.name, group: book.group ?? "" }, groups);
const twinBook = (book: EntryBook, groups: Groups): TwinBook => ({
  id: book.id,
  bookType: book.recordType as BookType,
  money: isMoney(kindOf(book, groups)),
});
/** The only one there is. */
const single = <T,>(list: T[]) => (list.length === 1 ? list[0] : undefined);
const line = (entry: { amount: number; date: Date }) => `${currency(entry.amount).trim()} on ${dayjs(fireDate(entry.date)).format("D MMM YY")}`;

/**
 * The same payment in another company of this person: which one, and its two
 * books. They are filled in from the last entry of this kind, or by the names.
 */
export function useTwin({
  editing,
  start,
  type,
  amount,
  date,
  rows,
  ...here
}: Pair & {
  editing?: SimpleVoucher;
  /** The other company's entry to begin with: its own one, or that of an entry that is copied. */
  start?: Twin | null;
  type: "CR" | "DR";
  amount: number | null;
  date: Date | null;
  /** The entries of the linked book. */
  rows: Parameters<typeof lastTwin>[0];
}) {
  const fy = useFYWatch();
  const me = fy.company;
  /** Switched on or off by hand. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<{ company?: string; book?: string; linked?: string }>({});
  const own = useTwinEntry(editing?.twin);
  const on = wanted ?? (!!start && !own.gone);

  const known = useKnownCompanies(on);
  const others = useMemo(
    () =>
      alphabetical(known.filter(({ id }) => id !== me.id)).map(({ id, name, fy: years }) => ({ id, name, year: (years ?? []).find((year) => year.name === fy.name) })),
    [fy.name, known, me.id]
  );
  const nameOf = (yearId?: string) => others.find(({ year }) => year?.id === yearId)?.name ?? "the other company";
  const last = useMemo(() => start ?? (here.linked ? lastTwin(rows, here.linked.id) : undefined), [here.linked, rows, start]);
  const open = others.filter(({ year }) => year);
  const guess = open.find(({ year }) => year!.id === last?.year) ?? (here.linked && bookFor(here.linked.name, open)) ?? single(open);
  const company = others.find(({ id }) => id === picked.company) ?? guess;
  const yearId = company?.year?.id;

  const there = useOtherYear(on ? yearId : null);
  const before = useTwinEntry(on && last?.year === yearId ? last : null).entry;
  const groups = there.fy?.groups as Groups | undefined;
  const books = useMemo(() => (there.fy ? ([...alphabetical(there.fy.accounts), ...alphabetical(there.fy.ledgers)] as EntryBook[]) : []), [there.fy]);
  /** Its cash and banks, with their kind. */
  const purses = useMemo(
    () => new Map(books.map((book) => [book.id, kindOf(book, groups ?? [])] as const).filter(([, kind]) => isMoney(kind))),
    [books, groups]
  );
  const purse = [here.book, here.linked].map((row) => row && kindOf(row, fy.groups as Groups)).find((kind) => kind && isMoney(kind));
  const { book, linked } = useMemo((): Pair => {
    const find = (id?: string | null) => books.find((row) => row.id === id) ?? null;
    // The bank first, whichever of the two its entry has as its first book.
    const used = before ? [before.primaryBook, before.secondaryBook] : [];
    if (used.length && !purses.has(used[0]) && purses.has(used[1])) used.reverse();
    const recent = yearId ? lastEntryBookId(yearId) : undefined;
    const all = Array.from(purses);
    const usual = single(all.filter(([, kind]) => kind === purse)) ?? single(all) ?? all.find(([id]) => id === recent);
    const first = find(picked.book) ?? find(used[0]) ?? find(usual?.[0]);
    const parties = books.filter((row) => !row.locked && !purses.has(row.id));
    return { book: first, linked: find(picked.linked) ?? find(used[1]) ?? bookFor(me.name, parties) ?? null };
  }, [before, books, me.name, picked, purse, purses, yearId]);

  const { year } = there;
  useEffect(() => {
    // They tell whether it is entered there already; saving needs them anyway.
    if (there.status === "ready" && book) void year!.ensureBookEntries(book.id).catch(() => undefined);
  }, [book, there.status, year]);

  const typeOfIt =
    here.book && here.linked && book && linked
      ? typeThere(type, [twinBook(here.book, fy.groups as Groups), twinBook(here.linked, fy.groups as Groups)], [twinBook(book, groups ?? []), twinBook(linked, groups ?? [])])
      : null;
  const fields =
    on && typeOfIt && book && linked && date && amount
      ? { date, amount, type: typeOfIt, primaryBook: book.id, primaryBookType: book.recordType as BookType, secondaryBook: linked.id, secondaryBookType: linked.recordType as BookType }
      : null;
  const stays = !!own.entry && own.year?.yearId === yearId;
  const rowsThere = [...(there.fy?.accounts ?? []), ...(there.fy?.ledgers ?? [])].find((row) => row.id === book?.id)?.transactions as unknown as SimpleVoucher[] | undefined;
  /** Typed in the other company's books before, by hand. */
  const already = fields && !stays ? findDuplicate(fields, (rowsThere ?? []).filter((row) => !row.twin)) : undefined;

  const locked = [book, linked].find((row) => row?.locked);
  const problem = !on
    ? own.entry && own.fy?.locked
      ? `FY ${fy.name} is locked in ${nameOf(editing?.twin?.year)}: it cannot be deleted there`
      : null
    : !company
      ? "Pick the company"
      : !company.year
        ? `${company.name} has no FY ${fy.name} yet`
        : company.year.locked || there.fy?.locked
          ? `FY ${fy.name} is locked in ${company.name}`
          : there.status === "loading"
            ? "Its books are being opened. A moment, please"
            : there.status !== "ready"
              ? "Its books are not on this device yet. Connect to the internet"
              : !book
                ? `Pick the book in ${company.name}`
                : !linked
                  ? `Pick the book that ${me.name} has in ${company.name}`
                  : book.id === linked.id
                    ? "Pick two different books"
                    : locked
                      ? `${locked.name} is locked in ${company.name}`
                      : null;

  const differs =
    editing && own.entry && (own.entry.amount !== editing.amount || !dayjs(fireDate(own.entry.date)).isSame(fireDate(editing.date), "day"));
  const note = !on
    ? own.gone
      ? `It is not in ${nameOf(editing?.twin?.year)} any more.`
      : own.entry
        ? `Saving deletes it in ${nameOf(editing?.twin?.year)}.`
        : null
    : already
      ? "It is entered there already. The two will be tied, nothing is added twice."
      : differs && stays
        ? `There it is ${line(own.entry!)}. Saving makes both the same.`
        : null;

  return {
    /** There is another company to write it in. */
    possible: others.length > 0,
    on,
    open: () => setWanted(true),
    close: () => setWanted(false),
    others,
    /** The one it would go to, also while it is off. */
    company,
    setCompany: (id: string) => setPicked({ company: id }),
    ready: on && there.status === "ready" && !there.fy?.locked,
    loading: on && !!yearId && (there.status === "loading" || there.status === null),
    yearId,
    books,
    book,
    linked,
    setBook: (id: string) => setPicked((prev) => ({ ...prev, company: company?.id, book: id })),
    setLinked: (id: string) => setPicked((prev) => ({ ...prev, company: company?.id, linked: id })),
    /** What the entry is in its first book. */
    type: typeOfIt,
    /** What a book there stands at once this is saved; null as long as that changes nothing in it. */
    balanceAfter: ({ id, balance = 0 }: EntryBook) => {
      const was = stays ? own.entry : already;
      const change = (fields ? effectOn(id, fields) : 0) - (was ? effectOn(id, was) : 0);
      return Math.abs(change) < 0.005 ? null : Math.round((balance + change) * 100) / 100;
    },
    problem,
    note,
    /** It was in the other company, and saving would take it out. */
    leaving: !on && !!own.entry,
    changed: wanted !== null || Object.keys(picked).length > 0,
    /** Saving concerns another company too. */
    active: on || !!editing?.twin,
    /** The next entry begins without it. */
    reset: () => {
      setWanted(false);
      setPicked({});
    },
    /** Saves the entry there and, by `write`, the one of these books with the id `id`. */
    save: (id: string, text: Pick<SimpleVoucher, "particular" | "reference">, write: (twin?: Twin) => Promise<unknown>) =>
      saveTwin({
        was: own.entry && own.year ? { year: own.year, entry: own.entry } : null,
        now: fields && year ? { year, fields: { ...fields, ...text, twin: { year: fy.id, id } }, known: already } : null,
        // Its books could not be opened: the tie stays as it was.
        here: (twin) => write(on || own.entry || own.gone ? twin : editing?.twin ?? undefined),
      }),
  };
}

export type TwinForm = ReturnType<typeof useTwin>;
