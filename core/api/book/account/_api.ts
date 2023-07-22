"use client";

import { sortBy } from "lodash";
import { useExecuteOperation, useFYState } from "../../state";
import { useTransactionAPI } from "../../transaction";
import { useBookState } from "../_api";
import { Book } from "../_schema";
import {
  AccountBook,
  AccountSubCategoryOptions,
  NewAccount,
  useValidateNewAccount,
} from "./_schema";

export const useAccountAPI = () => {
  const { setBook, getBook, addBook, removeBook } = useBookState();
  const { addOpeningTransaction } = useTransactionAPI();
  const validateNewAccount = useValidateNewAccount();

  const execute = useExecuteOperation();

  const createAccount = (payload: NewAccount): AccountBook => {
    const book = validateNewAccount(payload);
    addBook(book);

    // step 4 - first entry if any
    // if (payload.openBalance && payload.openParticular) {
    //   addOpeningTransaction(book.id, {
    //     amount:
    //       payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
    //     date: payload.openDate,
    //     type: payload.openBalance > 0 ? "CR" : "DR",
    //     particular: payload.openParticular,
    //     primaryBookType: book.type,
    //     primaryBook: book.id,
    //   });
    // }

    execute();

    return book;
  };

  const removeAccount = (data: AccountBook) => {
    if (!!data.linkedDepriciationLedger) {
      removeBook(data.linkedDepriciationLedger);
    }
    if (!!data.linkedIntLedger) {
      removeBook(data.linkedIntLedger);
    }
    if (!!data.linkedTdsLedger) {
      removeBook(data.linkedTdsLedger);
    }

    removeBook(data.id);

    execute();
  };

  const updateAccount = (id: string, payload: Partial<AccountBook>) => {
    const prev = getBook(id);
    setBook(id, {
      ...prev,
      ...payload,
    } as Book);
    execute();
  };

  return {
    createAccount,
    removeAccount,
    updateAccount,
  };
};

export const useAccountData = () => {
  const fy = useFYState();

  const cashAccountLength = fy.books.filter(
    (b) => b.subCategory === "Cash"
  ).length;
  const ppfAccountLength = fy.books.filter(
    (b) => b.subCategory === "PPF Account"
  ).length;

  // const cashAccounts =
  //   cashAccountLength > 0
  //     ? fy.books.filter((b) => b.subCategory === "Cash")[0]
  //     : undefined;

  const newAccountSubcategoryOptions = AccountSubCategoryOptions.filter(
    (opt) => {
      if (opt === "Cash" && cashAccountLength > 0) return false;
      if (opt === "PPF Account" && ppfAccountLength > 0) return false;

      return true;
    }
  );

  return {
    newAccountSubcategoryOptions,
    primaryAccounts: sortBy(
      fy.books.filter(
        (b) =>
          b.type === "Account" &&
          b.subCategory !== "Fixed Asset" &&
          b.subCategory !== "Fixed Deposit"
      ),
      "name"
    ),
  };
};
