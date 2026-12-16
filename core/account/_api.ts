"use client";

import { useYearContext } from "../year/context";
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
    deleteAccount: (id: string) => {
      void mutate((draft) => draft.deleteAccount(id));
    },
    updateAccountState: (
      id: string,
      updater: (prev: AccountBook) => Partial<AccountBook>
    ) => {
      void mutate(
        (draft) => {
          if (draft.accountView(id)) {
            draft.updateAccount(id, updater);
          }
        },
        { books: [id] }
      );
    },
    setAccountState: (account: AccountBook) => {
      void mutate((draft) => draft.setAccount(account));
    },
  };
};