"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { useYearContext } from "../year/context";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { useLedgersWatch } from "../year/hooks";
import { LedgerBook, NewLedgerBookPayload } from "./_schema";

export const useLedgersList = () => useLedgersWatch();

export const useLedgerAPI = () => {
  const { mutate, fy } = useYearContext();

  const getLedgerState = (id: string): LedgerBook | undefined =>
    fy?.ledgers.find((ledger) => ledger.id === id);

  return {
    getLedgerState,
    createLedger: async (payload: NewLedgerBookPayload) => {
      let created!: LedgerBook;
      await mutate((draft) => {
        created = draft.createLedger(payload);
      });
      return created;
    },
    /** Deletes the book with all its entries in one save; throws if it fails. */
    deleteLedger: (id: string) =>
      mutate(
        async (draft) => {
          const rows = draft.data.entries[id] || [];
          await draft.ensureEntries(Array.from(new Set(rows.flatMap(bookIdsForVoucher))));
          rows.forEach((row) => draft.deleteVoucher(row));
          draft.deleteLedger(id);
        },
        { books: [id] }
      ),
    updateLedgerState: (
      id: string,
      updater: (prev: LedgerBook) => Partial<LedgerBook>
    ) => {
      mutate(
        (draft) => {
          if (draft.ledgerView(id)) {
            draft.updateLedger(id, updater);
          }
        },
        { books: [id] }
      ).catch(reportSaveFailed);
    },
    setLedgerState: (ledger: LedgerBook) => {
      mutate((draft) => draft.setLedger(ledger)).catch(reportSaveFailed);
    },
  };
};