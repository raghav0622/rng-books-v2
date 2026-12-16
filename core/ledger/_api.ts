"use client";

import { useYearContext } from "../year/context";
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
    deleteLedger: (id: string) => {
      void mutate((draft) => draft.deleteLedger(id));
    },
    updateLedgerState: (
      id: string,
      updater: (prev: LedgerBook) => Partial<LedgerBook>
    ) => {
      void mutate(
        (draft) => {
          if (draft.ledgerView(id)) {
            draft.updateLedger(id, updater);
          }
        },
        { books: [id] }
      );
    },
    setLedgerState: (ledger: LedgerBook) => {
      void mutate((draft) => draft.setLedger(ledger));
    },
  };
};