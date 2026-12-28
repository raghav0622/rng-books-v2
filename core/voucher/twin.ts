import { fireDate } from "@/schema-utils";
import { v4 as uuidv4 } from "uuid";
import type { YearDraft } from "../year/draft";
import { bookIdsForVoucher } from "../year/mutate-preload";
import type { YearSession } from "../year/session";
import type { BookType, NewSimpleVoucerPayload, SimpleVoucher, Twin } from "./_schema";

/*
 * One payment between two companies, such as yourself and your HUF: an entry in
 * the books of each. Each of the two knows the year and id of the other.
 */

type Side = "CR" | "DR";
/** One of an entry's two books. `money`: cash or a bank. */
export type TwinBook = { id: string; bookType: BookType; money: boolean };

const flip = (type: Side): Side => (type === "CR" ? "DR" : "CR");
/** What the other side of `a` reads in `b`: another word in a book of its own kind, else the same. */
const opposite = (a: TwinBook, b: TwinBook, type: Side): Side => (a.bookType === b.bookType ? flip(type) : type);

/**
 * What the entry is in the first book there. Debit in these books is credit in
 * the other company's: its bank mirrors the bank here, its party the party here.
 */
export function typeThere(type: Side, [book, linked]: [TwinBook, TwinBook], [first, second]: [TwinBook, TwinBook]): Side {
  const crossed = book.money !== linked.money && first.money !== second.money && book.money !== first.money;
  return crossed ? opposite(linked, first, opposite(book, linked, type)) : opposite(book, first, type);
}

/** Words that say nothing about whose book it is. */
const COMMON = new Set("a ac account advance and bank c capital co company current given in of loan ltd limited llp m mr mrs ms name new old pvt private s shri smt taken the to with".split(" "));
const wordsOf = (name: string) =>
  Array.from(new Set(name.toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter((word) => word && !COMMON.has(word))));

/** The book, or the company, that goes by this name. "Sharma HUF" is one with "Ramesh Sharma HUF", but "Asha Sharma" is not. */
export function bookFor<T extends { name: string }>(name: string, list: T[]): T | undefined {
  const words = wordsOf(name);
  const found = list.flatMap((item) => {
    const own = wordsOf(item.name);
    const [less, more] = own.length < words.length ? [own, words] : [words, own];
    return less.length && less.every((word) => more.includes(word)) ? [{ item, both: less.length, extra: more.length - less.length }] : [];
  });
  return found.sort((a, b) => b.both - a.both || a.extra - b.extra)[0]?.item;
}

type Row = { date: Date; primaryBook: string; secondaryBook?: string; twin?: Twin | null };

/** The other company's side of the last entry made with this book: the next one mostly goes to the same books. */
export function lastTwin(rows: Row[], bookId: string): Twin | undefined {
  const with_ = rows.filter((row) => row.twin && [row.primaryBook, row.secondaryBook].includes(bookId));
  const newest = with_.reduce<Row | null>((last, row) => (last && fireDate(last.date) > fireDate(row.date) ? last : row), null);
  return newest?.twin ?? undefined;
}

/** Makes the entry in the other company's year, or changes it when it is there. */
export function writeTwin(draft: YearDraft, id: string, fields: NewSimpleVoucerPayload) {
  const there = draft.getVoucher(id) as SimpleVoucher | undefined;
  if (there) draft.updateSimpleVoucher(there, fields);
  else draft.createSimpleVoucher(fields, id);
}

/** The other company first: it may say no, and then nothing is written here either. */
export async function inBoth(there: () => Promise<unknown>, back: () => Promise<unknown>, here: () => Promise<unknown>) {
  await there();
  try {
    await here();
  } catch (error) {
    await back().catch(() => undefined);
    throw error;
  }
}

/** As much of another company's year as this needs. */
export type OtherYear = Pick<YearSession, "yearId" | "mutate" | "getVoucher">;
/** An entry of the same payment in another company. */
export type TwinEntry = { year: OtherYear; entry: SimpleVoucher };

/**
 * Saves an entry together with the one in the other company. `was`: where it is
 * now. `now`: where it should be; with `known` it was entered there before, and
 * the two are only tied. `here` writes the entry of these books.
 */
export async function saveTwin({ was, now, here }: {
  was?: TwinEntry | null;
  now?: { year: OtherYear; fields: NewSimpleVoucerPayload; known?: SimpleVoucher } | null;
  here: (twin?: Twin) => Promise<unknown>;
}) {
  const stays = was && was.year.yearId === now?.year.yearId ? was.entry : undefined;
  if (now) {
    const { year, known } = now;
    const id = (stays ?? known)?.id ?? uuidv4();
    const old = year.getVoucher(id) as SimpleVoucher | undefined;
    const fields = !stays && known ? { ...known, twin: now.fields.twin } : now.fields;
    const books = Array.from(new Set([now.fields, ...(old ? [old] : [])].flatMap(bookIdsForVoucher)));
    await inBoth(
      () => year.mutate((draft) => writeTwin(draft, id, fields), { books }),
      () =>
        year.mutate((draft) => {
          const made = draft.getVoucher(id) as SimpleVoucher | undefined;
          if (made && old) draft.updateSimpleVoucher(made, { ...old, twin: old.twin ?? undefined });
          else if (made) draft.deleteVoucher(made);
        }, { books }),
      () => here({ year: year.yearId, id })
    );
  } else {
    await here();
  }
  // Last: it is deleted there only when these books no longer count on it.
  if (was && !stays && was.year.getVoucher(was.entry.id)) {
    await was.year.mutate((draft) => void draft.takeVoucher(was.entry), { books: bookIdsForVoucher(was.entry) });
  }
}

/** What to say on each entry that another company has too. `names`: the company of each year. */
export function twinNotes(rows: { id: string; twin?: Twin | null }[], names: Map<string, string>): Map<string, string> {
  return new Map(rows.flatMap(({ id, twin }) => (twin ? [[id, `also in ${names.get(twin.year) ?? "another company"}`] as const] : [])));
}
