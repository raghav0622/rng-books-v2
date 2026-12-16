"use client";

import { AccountBook } from "../account/_schema";
import { LedgerBook } from "../ledger/_schema";
import { useYearContext } from "../year/context";

export function useConvertBook() {
  const { mutate } = useYearContext();

  return {
    toAccount(
      ledger: LedgerBook,
      group: string,
      bank?: { accountNumber: string; ifscCode: string }
    ) {
      void mutate(
        (draft) => draft.convertLedgerToAccount(ledger.id, group, bank),
        { fullYear: true }
      );
    },
    toLedger(account: AccountBook, group: string) {
      void mutate(
        (draft) => draft.convertAccountToLedger(account.id, group),
        { fullYear: true }
      );
    },
  };
}