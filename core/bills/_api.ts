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
import { MAX_PDF_BYTES, shrinkImage } from "./shrinkImage";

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
    "The file could not reach Firebase Storage. Check the connection, and that Storage is switched on in the Firebase console."
  );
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
  const user = useCurrentUserStrict();
  const { mutate, whenSaved, fy } = useYearContext();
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
    if (!fy) {
      throw new APIError("The books are still opening.");
    }
    const isPdf = file.type === "application/pdf";
    if (!isPdf && !file.type.startsWith("image/")) {
      throw new APIError("Pick a photo or a PDF.");
    }
    if (isPdf && file.size > MAX_PDF_BYTES) {
      throw new APIError("This PDF is over 5 MB.");
    }
    const body = isPdf ? file : await shrinkImage(file);
    const contentType = isPdf ? "application/pdf" : "image/jpeg";
    const bill: Bill = {
      path: `bills/${user.id}/${fy.id}/${entry.id}/${uuidv4()}.${isPdf ? "pdf" : "jpg"}`,
      name: file.name || (isPdf ? "Bill.pdf" : "Bill.jpg"),
      size: body.size,
      contentType,
    };
    try {
      await uploadBytes(ref(storage, bill.path), body, { contentType });
    } catch (error) {
      throw storageError(error);
    }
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
