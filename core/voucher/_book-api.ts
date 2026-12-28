import { reportSaveFailed } from "@/core/year/saveFailed";
import { useAccountAPI } from "../account";
import { useLedgerAPI } from "../ledger";
import { useYearContext } from "../year/context";
import type { Book } from "./_schema";
import { BookEntry } from "./_schema";

export type { Book };

export const useBookEntryAPI = () => {
  const { mutate } = useYearContext();
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const recalcBookEntries = (book: Book, transactions: BookEntry[]) => {
    mutate(
      (draft) => {
      const live = draft.bookView(book.id, book.recordType);
      if (!live) {
        return;
      }
      if (book.recordType === "account-book") {
        draft.updateAccount(book.id, () => ({ transactions }));
      } else {
        draft.updateLedger(book.id, () => ({ transactions }));
      }
      },
      { books: [book.id] }
    ).catch(reportSaveFailed);
  };

  return {
    recalcBookEntries,
    addEntryInBook: () => {
      throw new Error("Use voucher API");
    },
    removeEntryInBook: () => {
      throw new Error("Use voucher API");
    },
    updateSimpleVoucherInBook: () => {
      throw new Error("Use voucher API");
    },
    updateSpecialVoucherInBook: () => {
      throw new Error("Use voucher API");
    },
    moveEntryUp: (book: Book, transaction: BookEntry) => {
      mutate(
        (draft) => draft.moveEntry(book.id, book.recordType, transaction, -1),
        { books: [book.id] }
      ).catch(reportSaveFailed);
    },
    moveEntryDown: (book: Book, transaction: BookEntry) => {
      mutate(
        (draft) => draft.moveEntry(book.id, book.recordType, transaction, 1),
        { books: [book.id] }
      ).catch(reportSaveFailed);
    },
    getAccountState,
    getLedgerState,
  };
};