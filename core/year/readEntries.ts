import { doc, getDoc, getDocFromCache, getDocs, query, where, type Firestore } from "firebase/firestore";
import { APIError } from "@/rng-resource";
import { toFirestorePayload } from "@/schema-utils";
import { docOwnedByUser } from "../ownership";
import type { BookEntry } from "../voucher/_schema";
import { yearCollection } from "./io";

export type EntriesOf = { rows: BookEntry[]; stamp?: string };
type BookRef = { id: string; entriesStamp?: string; transactionCount?: number };
type EntriesDoc = { userId?: string; transactions?: BookEntry[]; stamp?: string };

export const ENTRIES_UNREADABLE = "Some entries could not be read. Check the connection and try again.";

/**
 * The entry lines of these books. A copy on this device is used, at no cost,
 * when its stamp is the one the book has now; the rest come from the server.
 *
 * With a weak connection Firestore answers from the device without saying so,
 * and what it does not have looks empty. Such a book is left out here and named
 * in `unread`: taken as empty, the next save would write over its entries.
 */
export async function readEntries(
  db: Firestore,
  fyId: string,
  userId: string,
  books: BookRef[]
): Promise<{ found: Map<string, EntriesOf>; unread: string[] }> {
  const found = new Map<string, EntriesOf>();
  const entries = yearCollection(db, fyId, "entries");
  // Plain dates: these lines are kept on the device, where Firestore's own would lose what they are.
  const take = (id: string, data: EntriesDoc) =>
    found.set(id, { rows: docOwnedByUser(data.userId, userId) ? toFirestorePayload(data.transactions ?? []) : [], stamp: data.stamp });

  await Promise.all(
    books.map(async (book) => {
      if (!book.entriesStamp) return;
      try {
        const data = (await getDocFromCache(doc(entries, book.id))).data() as EntriesDoc | undefined;
        if (data?.stamp === book.entriesStamp) take(book.id, data);
      } catch {
        // Not on this device.
      }
    })
  );

  const left = books.filter((book) => !found.has(book.id));
  const settle = (book: BookRef, data: EntriesDoc | undefined, fromCache: boolean) => {
    if (!fromCache) return void (data ? take(book.id, data) : found.set(book.id, { rows: [] }));
    // From the device: only when it agrees with the book as the device knows it.
    const count = data?.transactions?.length ?? 0;
    if (data?.stamp === book.entriesStamp && count === (book.transactionCount ?? 0)) {
      if (data) take(book.id, data);
      else found.set(book.id, { rows: [] });
    }
  };
  if (left.length > 10 && left.length === books.length) {
    const snap = await getDocs(query(entries, where("userId", "==", userId)));
    const byId = new Map(snap.docs.map((row) => [row.id, row.data() as EntriesDoc]));
    left.forEach((book) => settle(book, byId.get(book.id), snap.metadata.fromCache));
  } else {
    await Promise.all(
      left.map(async (book) => {
        try {
          const snap = await getDoc(doc(entries, book.id));
          settle(book, snap.exists() ? (snap.data() as EntriesDoc) : undefined, !!snap.metadata?.fromCache);
        } catch (error) {
          // Offline and not on this device; anything else (no permission) is told as it is.
          if (!/offline|unavailable/i.test(String((error as { code?: string })?.code ?? "") + String(error))) throw error;
        }
      })
    );
  }
  return { found, unread: books.filter((book) => !found.has(book.id)).map((book) => book.id) };
}

export const unreadable = () => new APIError(ENTRIES_UNREADABLE);
