"use client";

import { APIError } from "@/rng-resource";
import { Button, Snackbar } from "@mui/material";
import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { deleteBillFiles, useBillStorage } from "../bills/_api";
import { useYearContext } from "../year/context";
import type { RemovedVoucher } from "../year/draft";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { BookEntry, Voucher } from "./_schema";

const UNDO_MS = 8000;

const DeleteContext = createContext<((entry: Voucher | BookEntry) => Promise<void>) | null>(null);

/** Delete one entry from a list and offer Undo for a few seconds. */
export function useDeleteEntry() {
  const value = useContext(DeleteContext);
  if (!value) {
    throw new Error("UndoDeleteProvider is required");
  }
  return value;
}

/** Sits above the pages, so Undo stays while you move between books. */
export function UndoDeleteProvider({ children }: { children: React.ReactNode }) {
  const { mutate } = useYearContext();
  const storage = useBillStorage();
  const [note, setNote] = useState<{ key: number; text: string; undo: boolean } | null>(null);
  const removed = useRef<RemovedVoucher | null>(null);
  const key = useRef(0);

  const show = useCallback((text: string, undo = false) => {
    key.current += 1;
    setNote({ key: key.current, text, undo });
  }, []);

  // Once Undo is gone the deleted entry's bill files go too.
  const settle = useCallback(() => {
    const bills = removed.current?.voucher.bills;
    removed.current = null;
    if (bills?.length) {
      void deleteBillFiles(storage, bills);
    }
  }, [storage]);

  const remove = useCallback(
    async (entry: Voucher | BookEntry) => {
      try {
        let taken: RemovedVoucher | null = null;
        await mutate((draft) => {
          taken = draft.takeVoucher(entry);
        }, { books: bookIdsForVoucher(entry as { primaryBook: string; secondaryBook?: string }) });
        settle();
        removed.current = taken;
        show("Entry deleted", true);
      } catch (error) {
        show(error instanceof APIError ? error.message : "The entry could not be deleted.");
      }
    },
    [mutate, settle, show]
  );

  const undo = async () => {
    const item = removed.current;
    removed.current = null;
    setNote(null);
    if (!item) {
      return;
    }
    try {
      await mutate((draft) => draft.restoreVoucher(item), {
        books: bookIdsForVoucher(item.voucher as { primaryBook: string; secondaryBook?: string }),
      });
      show("Entry is back");
    } catch (error) {
      show(error instanceof APIError ? error.message : "The entry could not be brought back.");
    }
  };

  return (
    <DeleteContext.Provider value={remove}>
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
