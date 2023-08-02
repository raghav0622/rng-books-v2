"use client";

import { APIError } from "@/rng-resource";
import { sortBy } from "lodash";
import { v4 as uuidv4 } from "uuid";
import { useExecuteOperation, useFYState } from "../../state";
import { useBookAPI, useBookState } from "../_api";
import { useBookTransactionAPI } from "../transaction";
import { AccountBook, AccountSubCategoryOptions, NewAccount } from "./_schema";

export const useValidateNewAccount = () => {
  const { accounts, cashAccountLength, ppfAccountLength } = useAccountData();

  const isAccountNameUnique = (payload: string) => {
    return Boolean(accounts.filter((val) => val.name === payload).length === 0);
  };
  const isAccountNumberUnique = (account: string) => {
    return Boolean(
      accounts.filter((val) => val.accountNumber === account).length === 0
    );
  };

  return (payload: NewAccount) => {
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

    if (
      payload.subCategory !== "Cash" &&
      payload.subCategory !== "Fixed Asset" &&
      payload.subCategory !== "Other Accounts"
    ) {
      if (
        !!payload.accountNumber &&
        !isAccountNumberUnique(payload.accountNumber)
      ) {
        throw new APIError("Please  Account Number must be unqiue.");
      }
      if (!!!payload.accountNumber || !!!payload.ifscCode) {
        throw new APIError("Please add Account Number & IFSC Code");
      }
    }

    if (payload.subCategory === "Cash" && !!cashAccountLength) {
      throw new APIError("Only one cash account can be created.");
    }

    if (payload.subCategory === "PPF Account" && !!ppfAccountLength) {
      throw new APIError("Only one ppf account can be created.");
    }

    const newAccountGroup =
      payload.subCategory === "PPF Account"
        ? "bank-accounts"
        : payload.subCategory === "Savings Account"
        ? "saving-accounts"
        : payload.subCategory === "Overdraft Account"
        ? "ovderdraft-accounts"
        : payload.subCategory === "Fixed Asset"
        ? "fixed-assets"
        : payload.subCategory === "Fixed Deposit"
        ? "fixed-deposits"
        : payload.subCategory === "Other Accounts"
        ? "other-accounts"
        : undefined;

    const newAccount = {
      id: uuidv4(),
      balance: 0,
      locked: false,
      open: true,
      recordType: "book",
      transactionCount: 0,
      transactions: [],
      type: "Account",
      capital: false,
      closeDate: undefined,
      group: newAccountGroup,
      linkedDepriciationLedger: undefined,
      linkedIntLedger: undefined,
      linkedTdsLedger: undefined,

      name: payload.name,
      openDate: payload.openDate,
      subCategory: payload.subCategory,
      accountNumber: payload.accountNumber,
      ifscCode: payload.ifscCode,
    } as AccountBook;

    return newAccount;
  };
};

export const useAccountAPI = () => {
  const { addBook, removeBook, updateBook } = useBookAPI();
  const { getBook } = useBookState();
  const { addOpeningTransaction } = useBookTransactionAPI();
  const validateNewAccount = useValidateNewAccount();

  const execute = useExecuteOperation();

  const createAccount = (payload: NewAccount): AccountBook => {
    const book = validateNewAccount(payload);
    addBook(book);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      addOpeningTransaction(book.id, {
        amount: payload.openBalance,
        date: payload.openDate,
        particular: payload.openParticular,
      });
    }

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
    const prev = getBook(id) as AccountBook;

    if (prev.name !== payload.name) {
      if (!!prev.linkedDepriciationLedger) {
        updateBook(prev.linkedDepriciationLedger, {
          name: `Depriciation - ${payload.name}`,
        });
      }
      if (!!prev.linkedIntLedger) {
        updateBook(prev.linkedIntLedger, {
          name: `Interest - ${payload.name}`,
        });
      }
      if (!!prev.linkedTdsLedger) {
        updateBook(prev.linkedTdsLedger, {
          name: "TDS - " + payload.name,
        });
      }
    }

    updateBook(id, {
      ...payload,
    });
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

  const accounts = fy.books.filter(
    (b) => b.type === "Account"
  ) as AccountBook[];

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
    accounts,
    cashAccountLength,
    ppfAccountLength,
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
