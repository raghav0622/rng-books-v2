import { APIError } from "@/rng-resource";
import { atom, atomFamily, selector, useRecoilValue } from "recoil";
import { v4 } from "uuid";
import { FY } from "../fy";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import { AccountBook, NewAccountBookPayload } from "./_schema";

export const AccountsIdAtom = atom<string[]>({
  key: "accounts",
  default: [],
});

export const AccountBookAtomFamily = atomFamily<AccountBook, string>({
  key: "account",
  default: undefined,
});

export const AccountsWatchSelector = selector<
  Pick<FY, "accountsIds" | "accounts">
>({
  key: "fy-accounts-data",
  get({ get }) {
    const ids = get(AccountsIdAtom);
    const accounts = ids.map((id) => get(AccountBookAtomFamily(id)));

    return {
      accountsIds: ids,
      accounts,
    };
  },
});

export const useAccountsList = () => {
  const data = useRecoilValue(AccountsWatchSelector);

  return data;
};

export const useValidateNewAccount = () => {
  const { accounts } = useAccountsList();

  const isAccountNameUnique = (name: string) => {
    return Boolean(accounts.filter((val) => val.name === name).length === 0);
  };
  const isAccountNumberUnique = (accountNumber: string) => {
    return Boolean(
      accounts.filter((val) => val.accountNumber === accountNumber).length === 0
    );
  };

  return (payload: NewAccountBookPayload) => {
    if (!isAccountNameUnique(payload.name)) {
      throw new APIError("Account Name already in use!");
    }

    if (
      !(payload.openParticular === "" || !payload.openParticular) &&
      !payload.openBalance
    ) {
      throw new APIError("Add opening balance");
    }

    if (
      payload.openBalance &&
      (payload.openParticular === "" || !payload.openParticular)
    ) {
      throw new APIError("Add opening particular");
    }

    if (payload.group !== "Fixed Asset" && payload.group !== "Other Account") {
      if (
        !!payload.accountNumber &&
        !isAccountNumberUnique(payload.accountNumber)
      ) {
        throw new APIError("Account Number must be unqiue.");
      }
      if (!!!payload.accountNumber || !!!payload.ifscCode) {
        throw new APIError("Please add Account Number & IFSC Code");
      }
    }

    const newAccount = {
      balance: 0,
      group: payload.group,
      id: v4(),
      locked: false,
      name: payload.name,
      open: true,
      openDate: payload.openDate,
      recordType: "account-book",
      transactionCount: 0,
      transactions: [],
      accountNumber: payload.accountNumber,
      closeDate: undefined,
      ifscCode: payload.ifscCode,
      lastTransactionDate: payload.openDate,
      description: payload.description,
    } as AccountBook;

    return newAccount;
  };
};

export const useAccountAPI = () => {
  const { addID, removeID, populateIds, depopulateIds } =
    useIdsStateAPI(AccountsIdAtom);

  const {
    getAtom,
    depopulateAtom: resetAtom,
    setAtom,
    populateAtom,
    updateAtom,
  } = useAtomFamilyStateAPI(AccountBookAtomFamily);

  // const { addOpeningTransaction } = useBookTransactionAPI();
  const validateNewAccount = useValidateNewAccount();

  const addAccountState = (account: AccountBook) => {
    addID(account.id);
    setAtom(account.id, account);
  };

  const createAccount = (payload: NewAccountBookPayload): AccountBook => {
    const account = validateNewAccount(payload);
    addAccountState(account);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      // addOpeningTransaction(book.id, {
      //   amount: payload.openBalance,
      //   date: payload.openDate,
      //   particular: payload.openParticular,
      // });
    }

    return account;
  };

  const deleteAccount = (id: string) => {
    const data = getAtom(id);
    if (data !== undefined) {
      if (data.transactions.length > 0) {
        data.transactions.forEach((t) => {
          // deleteTransaction(t);
        });
      }
      resetAtom(id);
      removeID(id);
    }
  };

  return {
    createAccount,
    deleteAccount,
    getAccountState: getAtom,
    depopulateAccountState: resetAtom,
    setAccountState: setAtom,
    populateAccountState: populateAtom,
    updateAccountState: updateAtom,
    populateAccountIds: populateIds,
    depopulateAccountIds: depopulateIds,
  };
};
