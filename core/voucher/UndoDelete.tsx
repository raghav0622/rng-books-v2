"use client";

import { APIError } from "@/rng-resource";
import { Button, Snackbar } from "@mui/material";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deleteBillFiles, useBillStorage } from "../bills/_api";
import { tokens } from "../theme/theme";
import { useYearContext } from "../year/context";
import { SAVE_FAILED } from "../year/saveFailed";
import type { RemovedVoucher } from "../year/draft";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { BookEntry, Voucher } from "./_schema";
import { booksOfEntries } from "./bulkDelete";
import { TwinEntry, inBoth } from "./twin";

const UNDO_MS = 8000;
type Removed = {
  items: RemovedVoucher[];
  /** Whether the server took the delete. */
  sent: Promise<boolean>;
  /** The same payment, deleted in another company. */
  there?: { year: TwinEntry["year"]; item: RemovedVoucher };
};
const NONE: Removed = { items: [], sent: Promise.resolve(true) };

type Remove = (entry: Voucher | BookEntry) => Promise<void>;
type RemoveMany = (entries: (Voucher | BookEntry)[], twin?: TwinEntry) => Promise<boolean>;
const DeleteContext = createContext<{ one: Remove; many: RemoveMany } | null>(null);

function useDeleteContext() {
  const value = useContext(DeleteContext);
  if (!value) {
    throw new Error("UndoDeleteProvider is required");
  }
  return value;
}

/** Delete one entry from a list and offer Undo for a few seconds. */
export function useDeleteEntry() {
  return useDeleteContext().one;
}

/** Delete many entries in one save, or one here and in another company, and offer Undo for all of them. */
export function useDeleteEntries() {
  return useDeleteContext().many;
}

/** Sits above the pages, so Undo stays while you move between books. */
export function UndoDeleteProvider({ children }: { children: React.ReactNode }) {
  const { mutate, whenSent } = useYearContext();
  const storage = useBillStorage();
  const [note, setNote] = useState<{ key: number; text: string; undo: boolean } | null>(null);
  // Taken in this order; Undo puts them back last first.
  const removed = useRef<Removed>(NONE);
  const key = useRef(0);

  const show = useCallback((text: string, undo = false) => {
    key.current += 1;
    setNote({ key: key.current, text, undo });
  }, []);

  // Once Undo is gone the deleted entry's bill files go too.
  const settle = useCallback(() => {
    const { items, sent, there } = removed.current;
    const bills = [...items, ...(there ? [there.item] : [])].flatMap((item) => item.voucher.bills ?? []);
    removed.current = NONE;
    // Only when the delete itself is on the server; a taken-back delete keeps its bills.
    if (bills.length) void sent.then((saved) => (saved ? deleteBillFiles(storage, bills) : undefined));
  }, [storage]);

  // The delete was taken back: there is nothing to undo.
  useEffect(() => {
    const failed = () => {
      removed.current = NONE;
      setNote(null);
    };
    window.addEventListener(SAVE_FAILED, failed);
    return () => window.removeEventListener(SAVE_FAILED, failed);
  }, []);

  const remove = useCallback(
    async (entry: Voucher | BookEntry) => {
      try {
        let taken: RemovedVoucher | null = null;
        await mutate((draft) => void (taken = draft.takeVoucher(entry)), {
          books: bookIdsForVoucher(entry as { primaryBook: string; secondaryBook?: string }),
        });
        settle();
        removed.current = { items: taken ? [taken] : [], sent: whenSent() };
        show("Entry deleted", true);
      } catch (error) {
        show(error instanceof APIError ? error.message : "The entry could not be deleted.");
      }
    },
    [mutate, settle, show, whenSent]
  );

  const removeMany = useCallback<RemoveMany>(
    async (entries, twin) => {
      if (!entries.length) return true;
      try {
        const taken: RemovedVoucher[] = [];
        let there: Removed["there"];
        const books = twin && { books: bookIdsForVoucher(twin.entry) };
        await inBoth(
          async () => twin && (await twin.year.mutate((draft) => void (there = { year: twin.year, item: draft.takeVoucher(twin.entry) }), books)),
          async () => there && (await there.year.mutate((draft) => draft.restoreVoucher(there!.item), books)),
          () =>
            mutate((draft) => entries.forEach((entry) => void taken.push(draft.takeVoucher(entry))), {
              books: booksOfEntries(entries as { primaryBook: string; secondaryBook?: string }[]),
            })
        );
        settle();
        removed.current = { items: taken, sent: whenSent(), there };
        show(there ? "Entry deleted in both companies" : taken.length === 1 ? "Entry deleted" : `${taken.length} entries deleted`, true);
        return true;
      } catch (error) {
        show(error instanceof APIError ? error.message : "The entries could not be deleted.");
        return false;
      }
    },
    [mutate, settle, show, whenSent]
  );

  const value = useMemo(() => ({ one: remove, many: removeMany }), [remove, removeMany]);

  const undo = async () => {
    const { items, there } = removed.current;
    removed.current = NONE;
    setNote(null);
    if (!items.length) {
      return;
    }
    try {
      await mutate(
        (draft) => [...items].reverse().forEach((item) => draft.restoreVoucher(item)),
        { books: booksOfEntries(items.map((item) => item.voucher as { primaryBook: string; secondaryBook?: string })) }
      );
      if (there) {
        await there.year.mutate((draft) => draft.restoreVoucher(there.item), {
          books: bookIdsForVoucher(there.item.voucher as { primaryBook: string; secondaryBook?: string }),
        });
      }
      show(there ? "Entry is back in both companies" : items.length === 1 ? "Entry is back" : `${items.length} entries are back`);
    } catch (error) {
      show(error instanceof APIError ? error.message : "The entry could not be brought back.");
    }
  };

  return (
    <DeleteContext.Provider value={value}>
      {children}
      <Snackbar
        key={note?.key}
        open={!!note}
        autoHideDuration={note?.undo ? UNDO_MS : 4000}
        onClose={(_, reason) => {
          if (reason !== "clickaway") {
            setNote(null);
            settle();
          }
        }}
        message={note?.text}
        action={
          note?.undo ? (
            <Button size="small" onClick={undo} sx={{ color: tokens.brassLight, fontWeight: 700 }}>
              Undo
            </Button>
          ) : undefined
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </DeleteContext.Provider>
  );
}
