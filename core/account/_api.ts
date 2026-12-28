"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { useYearContext } from "../year/context";
import { bookIdsForVoucher } from "../year/mutate-preload";
import { useAccountsWatch } from "../year/hooks";
import { AccountBook, NewAccountBookPayload } from "./_schema";

export const useAccountsList = () => useAccountsWatch();

export const useAccountAPI = () => {
  const { mutate, fy } = useYearContext();

  const getAccountState = (id: string): AccountBook | undefined =>
    fy?.accounts.find((account) => account.id === id);

  return {
    getAccountState,
    createAccount: async (payload: NewAccountBookPayload) => {
      let created!: AccountBook;
      await mutate((draft) => {
        created = draft.createAccount(payload);
      });
      return created;
    },
    /** Deletes the book with all its entries in one save; throws if it fails. */
    deleteAccount: (id: string) =>
      mutate(
        async (draft) => {
          const rows = draft.data.entries[id] || [];
          await draft.ensureEntries(Array.from(new Set(rows.flatMap(bookIdsForVoucher))));
          rows.forEach((row) => draft.deleteVoucher(row));
          draft.deleteAccount(id);
        },
        { books: [id] }
      ),
    updateAccountState: (
      id: string,
      updater: (prev: AccountBook) => Partial<AccountBook>
    ) => {
      mutate(
        (draft) => {
          if (draft.accountView(id)) {
            draft.updateAccount(id, updater);
          }
        },
        { books: [id] }
      ).catch(reportSaveFailed);
    },
    setAccountState: (account: AccountBook) => {
      mutate((draft) => draft.setAccount(account)).catch(reportSaveFailed);
    },
  };
};