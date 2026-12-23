import type { CheckItem, Finding } from "./checks";

/** What the owner said about one line of Check books. Kept on the year. */
export type CheckNote = {
  /** The check and the entry, book or day it is about. */
  id: string;
  /** How the line stood when it was marked fine. */
  sign: string;
  fine: boolean;
  comment?: string;
  at: number;
};

/** These mean the books themselves do not add up, so they cannot be waved off. */
export const MUST_FIX = new Set(["one-sided", "balance", "lost", "running-balance", "line-twice", "month-agrees"]);

export const noteId = (check: string, item: CheckItem) => `${check}|${item.key ?? ""}`;

export function readCheckNotes(value: unknown): CheckNote[] {
  return Array.isArray(value) ? value.filter((note) => !!note && typeof note.id === "string") : [];
}

/** `notes` with these put in; one with neither a tick nor a comment is taken out. */
export function withCheckNotes(notes: CheckNote[], changes: CheckNote[]): CheckNote[] {
  const byId = new Map(notes.map((note) => [note.id, note]));
  changes.forEach(({ comment, ...note }) => {
    const text = comment?.trim();
    if (note.fine || text) byId.set(note.id, text ? { ...note, comment: text } : note);
    else byId.delete(note.id);
  });
  return Array.from(byId.values());
}

/**
 * Findings still to look at, and those marked fine. A mark holds only while the
 * line stands as it was: change the entry's amount or date and it comes back.
 */
export function splitFine(findings: Finding[], notes: CheckNote[]): { open: Finding[]; fine: Finding[] } {
  const byId = new Map(notes.map((note) => [note.id, note]));
  const part = (wanted: boolean) =>
    findings
      .map((finding) => ({
        ...finding,
        items: finding.items.filter((item) => {
          const note = byId.get(noteId(finding.id, item));
          const fine = !!note?.fine && note.sign === (item.sign ?? "") && !MUST_FIX.has(finding.id);
          return fine === wanted;
        }),
      }))
      .filter((finding) => finding.items.length > 0);
  return { open: part(false), fine: part(true) };
}
