"use client";

import { APIError } from "@/rng-resource";
import { Button, Snackbar } from "@mui/material";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deleteBillFiles, useBillStorage } from "../bills/_api";
import { useYearContext } from "../year/context";
import { SAVE_FAILED } from "../year/saveQueue";
import type { RemovedVoucher } from "../year/draft";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { BookEntry, Voucher } from "./_schema";
import { booksOfEntries } from "./bulkDelete";

const UNDO_MS = 8000;

type Remove = (entry: Voucher | BookEntry) => Promise<void>;
type RemoveMany = (entries: (Voucher | BookEntry)[]) => Promise<boolean>;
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

/** Delete many entries in one save and offer Undo for all of them. */
export function useDeleteEntries() {
  return useDeleteContext().many;
}

/** Sits above the pages, so Undo stays while you move between books. */
export function UndoDeleteProvider({ children }: { children: React.ReactNode }) {
  const { mutate, whenSaved } = useYearContext();
  const storage = useBillStorage();
  const [note, setNote] = useState<{ key: number; text: string; undo: boolean } | null>(null);
  // Taken in this order; Undo puts them back last first.
  const removed = useRef<RemovedVoucher[]>([]);
  const key = useRef(0);

  const show = useCallback((text: string, undo = false) => {
    key.current += 1;
    setNote({ key: key.current, text, undo });
  }, []);

  // Once Undo is gone the deleted entry's bill files go too.
  const settle = useCallback(() => {
    const bills = removed.current.flatMap((item) => item.voucher.bills ?? []);
    removed.current = [];
    if (bills.length) {
      // Only when the delete itself was saved; a taken-back delete keeps its bills.
      void whenSaved().then((saved) => (saved ? deleteBillFiles(storage, bills) : undefined));
    }
  }, [storage, whenSaved]);

  // The delete was taken back: there is nothing to undo.
  useEffect(() => {
    const failed = () => {
      removed.current = [];
      setNote(null);
    };
    window.addEventListener(SAVE_FAILED, failed);
    return () => window.removeEventListener(SAVE_FAILED, failed);
  }, []);

  const remove = useCallback(
    async (entry: Voucher | BookEntry) => {
      try {
        let taken: RemovedVoucher | null = null;
        await mutate(async (draft) => {
          // With its edit history, should it be put back.
          await draft.ensureVoucher(entry.id);
          taken = draft.takeVoucher(entry);
        }, { books: bookIdsForVoucher(entry as { primaryBook: string; secondaryBook?: string }) });
        settle();
        removed.current = taken ? [taken] : [];
        show("Entry deleted", true);
      } catch (error) {
        show(error instanceof APIError ? error.message : "The entry could not be deleted.");
      }
    },
    [mutate, settle, show]
  );

  const removeMany = useCallback<RemoveMany>(
    async (entries) => {
      if (!entries.length) return true;
      try {
        const taken: RemovedVoucher[] = [];
        await mutate(async (draft) => {
          if (entries.length <= 25) await Promise.all(entries.map((entry) => draft.ensureVoucher(entry.id)));
          entries.forEach((entry) => taken.push(draft.takeVoucher(entry)));
        }, { books: booksOfEntries(entries as { primaryBook: string; secondaryBook?: string }[]) });
        settle();
        removed.current = taken;
        show(taken.length === 1 ? "Entry deleted" : `${taken.length} entries deleted`, true);
        return true;
      } catch (error) {
        show(error instanceof APIError ? error.message : "The entries could not be deleted.");
        return false;
      }
    },
    [mutate, settle, show]
  );

  const value = useMemo(() => ({ one: remove, many: removeMany }), [remove, removeMany]);

  const undo = async () => {
    const items = removed.current;
    removed.current = [];
    setNote(null);
    if (!items.length) {
      return;
    }
    try {
      await mutate(
        (draft) => [...items].reverse().forEach((item) => draft.restoreVoucher(item)),
        { books: booksOfEntries(items.map((item) => item.voucher as { primaryBook: string; secondaryBook?: string })) }
      );
      show(items.length === 1 ? "Entry is back" : `${items.length} entries are back`);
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
            <Button size="small" onClick={undo} sx={{ color: "inherit", fontWeight: 800 }}>
              Undo
            </Button>
          ) : undefined
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 96, md: 24 } }}
      />
    </DeleteContext.Provider>
  );
}
