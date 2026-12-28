import { fireDate } from "@/schema-utils";
import type { EntryChange, Voucher } from "../voucher/_schema";

/** How many edits of an entry are remembered. */
const KEEP = 10;

export const lastChanges = (changes: EntryChange[]) => changes.slice(-KEEP);

const time = (change: EntryChange) => fireDate(change.at).getTime();

/** The entry with the edits both of them know, each once and the oldest first. */
export function withHistory<T extends Pick<Voucher, "history">>(voucher: T, other: EntryChange[] | undefined): T {
  if (!other?.length) return voucher;
  const known = new Map([...other, ...(voucher.history ?? [])].map((change) => [time(change), change]));
  return { ...voucher, history: lastChanges(Array.from(known.values()).sort((a, b) => time(a) - time(b))) };
}
