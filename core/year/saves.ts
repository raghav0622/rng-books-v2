import { v4 as uuidv4 } from "uuid";
import type { FyHeader } from "./types";

/**
 * The year's header remembers its last saves and what each one wrote. A device
 * that has the year already can see from the header alone (one read) that
 * nothing changed, or which few books to read again.
 */
export type SaveNote = {
  id: string;
  /** The revision this save made. */
  rev: number;
  /** How the year stood before it: the key of the save it was made on. */
  from: string;
  books: string[];
  groups: string[];
  /** Too much to name: read everything. */
  all?: boolean;
};

const KEEP = 40;
const NAMED = 60;

export const newStamp = () => uuidv4().slice(0, 13);

export const noteKey = (note: SaveNote) => `${note.rev}:${note.id}`;

/** Which state of the books a header stands for. */
export function saveKey(header: Pick<FyHeader, "revision" | "saves">): string {
  const revision = header.revision ?? 0;
  const last = header.saves?.[header.saves.length - 1];
  // An older version of the app raises the revision and leaves the notes as they are.
  return last?.rev === revision ? noteKey(last) : `${revision}:`;
}

export const hasSave = (header: Pick<FyHeader, "saves">, id: string) => !!header.saves?.some((note) => note.id === id);

/** The header after one more save, which wrote these books and groups. */
export function withSave<T extends Pick<FyHeader, "revision" | "saves">>(
  header: T,
  { id, books, groups }: { id: string; books: string[]; groups: string[] }
): T {
  const rev = (header.revision ?? 0) + 1;
  const all = books.length + groups.length > NAMED;
  const note: SaveNote = { id, rev, from: saveKey(header), books: all ? [] : books, groups: all ? [] : groups, ...(all ? { all } : {}) };
  return { ...header, revision: rev, saves: [...(header.saves ?? []), note].slice(-KEEP) };
}

/** The books and groups written since the year stood at `key`; null when that is not known. */
export function changedSince(header: Pick<FyHeader, "revision" | "saves">, key: string): { books: string[]; groups: string[] } | null {
  const books = new Set<string>();
  const groups = new Set<string>();
  const notes = header.saves ?? [];
  let at = saveKey(header);
  for (let i = notes.length - 1; at !== key; i -= 1) {
    const note = notes[i];
    if (!note || noteKey(note) !== at || note.all) return null;
    note.books.forEach((id) => books.add(id));
    note.groups.forEach((id) => groups.add(id));
    at = note.from;
  }
  return { books: Array.from(books), groups: Array.from(groups) };
}

export function readSaves(value: unknown): SaveNote[] | undefined {
  return Array.isArray(value) ? value.filter((note) => !!note && typeof note.id === "string" && Array.isArray(note.books) && Array.isArray(note.groups)) : undefined;
}
