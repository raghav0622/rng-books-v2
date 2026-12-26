"use client";

import { APIError } from "@/rng-resource";
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  listAll,
  ref,
  uploadBytes,
  type FirebaseStorage,
  type StorageReference,
} from "firebase/storage";
import { useFirebaseApp } from "reactfire";
import { v4 as uuidv4 } from "uuid";
import { useCurrentUserStrict } from "../auth/_context";
import { useYearContext } from "../year/context";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { Bill, BookEntry, Voucher } from "../voucher/_schema";
import { attachmentProblem, shrinkImage } from "./shrinkImage";

export const MAX_BILLS = 5;

export function useBillStorage(): FirebaseStorage {
  const storage = getStorage(useFirebaseApp());
  // Fail in seconds, not minutes, when Storage is not switched on.
  storage.maxOperationRetryTime = 8000;
  storage.maxUploadRetryTime = 20000;
  return storage;
}

function storageError(error: unknown): APIError {
  const code =
    error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "storage/unauthorized") {
    return new APIError("Firebase refused the file. Check that storage.rules is deployed.");
  }
  if (code === "storage/object-not-found") {
    return new APIError("This file is no longer there.");
  }
  return new APIError(
    "The attachment could not be sent. Check the connection, and that Storage is switched on in the Firebase console."
  );
}

/** Sends one photo or PDF. It shows on the entry once the entry has what this returns. */
export function useSendBill() {
  const storage = useBillStorage();
  const user = useCurrentUserStrict();
  const { fy } = useYearContext();

  return async (entryId: string, file: File): Promise<Bill> => {
    if (!fy) {
      throw new APIError("The books are still opening.");
    }
    const problem = attachmentProblem(file);
    if (problem) {
      throw new APIError(problem);
    }
    const isPdf = file.type === "application/pdf";
    const body = isPdf ? file : await shrinkImage(file);
    const contentType = isPdf ? "application/pdf" : "image/jpeg";
    const path = `bills/${user.id}/${fy.id}/${entryId}/${uuidv4()}.${isPdf ? "pdf" : "jpg"}`;
    try {
      await uploadBytes(ref(storage, path), body, { contentType });
    } catch (error) {
      throw storageError(error);
    }
    return { path, name: file.name || (isPdf ? "Attachment.pdf" : "Photo.jpg"), size: body.size, contentType };
  };
}

/** Best effort: a file that stays behind must never stop the books from saving. */
export async function deleteBillFiles(storage: FirebaseStorage, bills: Bill[]) {
  await Promise.all(
    bills.map((bill) => deleteObject(ref(storage, bill.path)).catch(() => undefined))
  );
}

/** Remove every bill of a deleted year. Best effort, like deleteBillFiles. */
export async function deleteYearBills(storage: FirebaseStorage, userId: string, fyId: string) {
  const clear = async (folder: StorageReference): Promise<void> => {
    const found = await listAll(folder);
    await Promise.all(found.items.map((item) => deleteObject(item).catch(() => undefined)));
    await Promise.all(found.prefixes.map(clear));
  };
  try {
    await clear(ref(storage, `bills/${userId}/${fyId}`));
  } catch {
    // Storage is not switched on, or offline.
  }
}

export function useEntryBills(entry: Voucher | BookEntry) {
  const storage = useBillStorage();
  const send = useSendBill();
  const { mutate, whenSaved } = useYearContext();
  const bills = entry.bills ?? [];

  const save = (change: (current: Bill[]) => Bill[]) =>
    mutate(
      async (draft) => {
        await draft.ensureVoucher(entry.id);
        const current = draft.getVoucher(entry.id)?.bills ?? [];
        draft.setVoucherBills(entry.id, change(current));
      },
      { books: bookIdsForVoucher(entry as { primaryBook: string; secondaryBook?: string }) }
    );

  const add = async (file: File) => {
    const bill = await send(entry.id, file);
    try {
      await save((current) => [...current, bill]);
    } catch (error) {
      await deleteBillFiles(storage, [bill]);
      throw error;
    }
  };

  const remove = async (bill: Bill) => {
    await save((current) => current.filter((item) => item.path !== bill.path));
    // Not if the change was taken back: the entry still has this bill.
    void whenSaved().then((saved) => (saved ? deleteBillFiles(storage, [bill]) : undefined));
  };

  const url = async (bill: Bill) => {
    try {
      return await getDownloadURL(ref(storage, bill.path));
    } catch (error) {
      throw storageError(error);
    }
  };

  return { bills, add, remove, url };
}
