import { doc, runTransaction, type Firestore, type Transaction } from "firebase/firestore";
import { docOwnedByUser } from "../ownership";
import type { EntryChange, Voucher } from "../voucher/_schema";
import { headerOf, voucherOf, type StoredOp } from "./docs";
import { withHistory } from "./history";
import { fyDoc, isSplitHeader } from "./io";
import { hasSave, noteKey, saveKey, type SaveNote } from "./saves";
import type { DeletedEntry, FyHeader } from "./types";

/** A change to the year that the server does not have yet. */
export type Change = {
  /** The save it makes, and how the year stood before it. */
  id: string;
  base: string;
  ops: StoredOp[];
  /** Ids of the entries, books and groups that are new with it. */
  made: string[];
  /** It also changed or deleted something that was there before. */
  other: boolean;
};

/** Made on books that may be old: such a change never goes in as it is. */
export const UNSURE = "?";

/** Firestore takes about 500 documents in one write. */
const MOST = 400;

export type Sent = {
  /** Those of the changes the server has now. */
  sent: Set<Change>;
  /** Someone else saved first: the year as it is there. The rest was not written. */
  conflict?: FyHeader;
  /** The year is not there any more. */
  gone?: boolean;
};

/** Several changes as one: how each document is after the last of them. */
export function joined(changes: Pick<Change, "ops">[]): StoredOp[] {
  const last = new Map<string, StoredOp>();
  changes.forEach(({ ops }) =>
    ops.forEach((op) => {
      const before = last.get(op.at);
      if (op.kind !== "merge" || !before) last.set(op.at, op);
      else if (before.kind === "delete") last.set(op.at, { ...op, kind: "set" });
      else last.set(op.at, { ...before, data: { ...before.data, ...op.data } });
    })
  );
  return Array.from(last.values());
}

const notesOf = ({ ops }: Change) => ((ops.find((op) => op.at === "")?.data?.saves as SaveNote[] | undefined) ?? []).slice();
/** How the year stands once this change is in. */
const madeKey = (change: Change) => noteKey(notesOf(change).pop()!);
/** The mark of a change that is only written in part. */
const begunNote = (change: Change): SaveNote => ({ ...notesOf(change).pop()!, id: change.id + "~", books: [], groups: [], all: true });
const begunKey = (change: Change) => noteKey(begunNote(change));

/** Notes on Check books may be written in a locked year; nothing else. */
const writesBooks = (change: Change) => change.ops.some((op) => op.at !== "");

/** Those that arrived before, when only the answer was lost. */
function arrived(header: FyHeader, changes: Change[]): Set<Change> {
  const there = new Set(changes.filter((change) => hasSave(header, change.id)));
  // What one was made on arrived before it. The header names only the last saves.
  there.forEach((change) => {
    const before = changes.find((other) => madeKey(other) === change.base);
    if (before) there.add(before);
  });
  return there;
}

/**
 * Writes each change only if the year on the server is still the one it was
 * made on. The check and the write are one step there, so a save from another
 * device can never be written over. Nor can one of another window of this
 * browser: changes go together only if each was made on the one before it.
 */
export async function sendChanges(db: Firestore, yearId: string, userId: string, changes: Change[]): Promise<Sent> {
  const sent = new Set<Change>();
  while (sent.size < changes.length) {
    const { done, big, ...stop } = await runTransaction(db, async (tx): Promise<Step> => {
      const header = await headerNow(tx, db, yearId, userId);
      if (!header) return { done: [], gone: true };
      const there = arrived(header, changes);
      const done = Array.from(there);
      const left = changes.filter((change) => !sent.has(change) && !there.has(change));
      if (!left.length) return { done };
      const at = saveKey(header);
      const next = left.find((change) => at === change.base || at === begunKey(change));
      if (!next || (header.locked && left.some(writesBooks))) return { done, conflict: header };

      let ops = joined([next]);
      if (ops.length > MOST) return { done, big: { change: next, ops: await withHistories(tx, db, yearId, header, ops) } };
      const together = [next];
      for (;;) {
        const made = madeKey(together[together.length - 1]);
        const after = left.find((change) => change.base === made);
        if (!after) break;
        const more = joined([...together, after]);
        if (more.length > MOST) break;
        together.push(after);
        ops = more;
      }
      write(tx, db, yearId, await withHistories(tx, db, yearId, header, ops));
      return { done: [...done, ...together] };
    });
    done.forEach((change) => sent.add(change));
    if (stop.conflict || stop.gone) return { sent, ...stop };
    if (big) {
      const stopped = await sendBig(db, yearId, userId, big.change, big.ops);
      if (stopped) return { sent, ...stopped };
      sent.add(big.change);
    }
  }
  return { sent };
}
/** One write, or what stood in its way. `big` is more than one can hold. */
type Step = Omit<Sent, "sent"> & { done: Change[]; big?: { change: Change; ops: StoredOp[] } };

/**
 * More than one write can hold. The first marks the year as being written, the
 * last gives it its new state, so another device never takes half for the whole
 * for long. Cut off in the middle, all of it is sent again. If another device
 * saved on top of a half, that is a save in between like any other.
 */
async function sendBig(db: Firestore, yearId: string, userId: string, change: Change, ops: StoredOp[]): Promise<Omit<Sent, "sent"> | null> {
  const header = ops.find((op) => op.at === "")!;
  const rest = ops.filter((op) => op !== header);
  const note = begunNote(change);
  const begun: StoredOp = { kind: "merge", at: "", data: { revision: note.rev, saves: [...notesOf(change).slice(0, -1), note] } };
  for (let index = 0; index < rest.length; index += MOST - 1) {
    const part = rest.slice(index, index + MOST - 1);
    const isLast = index + MOST - 1 >= rest.length;
    const stopped = await runTransaction(db, async (tx) => {
      const now = await headerNow(tx, db, yearId, userId);
      if (!now) return { gone: true };
      const at = saveKey(now);
      if (now.locked || (at !== begunKey(change) && !(index === 0 && at === change.base))) return { conflict: now };
      write(tx, db, yearId, [isLast ? header : begun, ...part]);
      return null;
    });
    if (stopped) return stopped;
  }
  return null;
}

async function headerNow(tx: Transaction, db: Firestore, yearId: string, userId: string): Promise<FyHeader | null> {
  const raw = (await tx.get(fyDoc(db, yearId))).data() as Record<string, unknown> | undefined;
  return raw && isSplitHeader(raw) && docOwnedByUser(raw.userId as string | undefined, userId) ? headerOf(yearId, raw) : null;
}

/**
 * Entries are changed on the screen without waiting for their own documents.
 * The edit history there is put to what this device knows, also that of a
 * deleted entry, which the header keeps from then on.
 */
async function withHistories(tx: Transaction, db: Firestore, yearId: string, header: FyHeader, ops: StoredOp[]): Promise<StoredOp[]> {
  const there = new Map<string, EntryChange[] | undefined>((header.deletedEntries ?? []).map(({ voucher }) => [voucher.id, voucher.history]));
  await Promise.all(
    ops.filter((op) => op.more).map(async ({ at }) => {
      const data = (await tx.get(refOf(db, yearId, at))).data();
      if (data) there.set(at.split("/")[1], voucherOf(data).history);
    })
  );
  const whole = (voucher: Pick<Voucher, "history">, id: string) => withHistory(voucher, there.get(id));
  return ops.map((op) => {
    if (op.kind === "set" && op.at.startsWith("vouchers/")) return { ...op, data: whole(op.data as Pick<Voucher, "history">, op.at.split("/")[1]) };
    if (op.at !== "" || !op.data?.deletedEntries) return op;
    const deletedEntries = (op.data.deletedEntries as DeletedEntry[]).map((item) => ({ ...item, voucher: whole(item.voucher, item.voucher.id) }));
    return { ...op, data: { ...op.data, deletedEntries } };
  });
}

const refOf = (db: Firestore, yearId: string, at: string) => (at ? doc(db, "fy", yearId, ...at.split("/")) : fyDoc(db, yearId));

function write(tx: Transaction, db: Firestore, yearId: string, ops: StoredOp[]) {
  ops.forEach(({ kind, at, data = {} }) => {
    const ref = refOf(db, yearId, at);
    if (kind === "delete") tx.delete(ref);
    else if (kind === "merge") tx.set(ref, data, { merge: true });
    else tx.set(ref, data);
  });
}
