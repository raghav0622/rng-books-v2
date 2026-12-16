"use client";

import { LedgerBook } from "../ledger/_schema";
import { useYearContext } from "../year/context";

export function useMergeLedgers() {
  const { mutate, ensureFullYear } = useYearContext();

  return {
    merge(source: LedgerBook, target: LedgerBook) {
      void (async () => {
        await ensureFullYear();
        await mutate((draft) => draft.mergeLedgers(source.id, target.id), {
          fullYear: true,
        });
      })();
    },
  };
}