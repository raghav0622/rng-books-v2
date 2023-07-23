"use client";

import { APIError } from "@/rng-resource";
import { v4 } from "uuid";
import { useExecuteOperation, useFYState } from "../../state";
import { useBookAPI, useBookState } from "../_api";
import { AccountBook } from "../account";
import { useBookTransactionAPI } from "../transaction";
import { LedgerBook, NewLedger } from "./_schema";

export const useValidateNewLedger = () => {
  const { ledgers } = useLedgerData();

  return (payload: NewLedger) => {
    if (ledgers.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Book Name already in use!");
    }
    if (payload.group !== undefined && payload.capital === true) {
      throw new APIError("Both BookGroup & Capital can not be selected.");
    }

    if (
      !(payload.openParticular === "" || !payload.openParticular) &&
      !payload.openBalance
    ) {
      throw new APIError("Add opening balance", "openBalance");
    }

    if (
      payload.openBalance &&
      (payload.openParticular === "" || !payload.openParticular)
    ) {
      throw new APIError("Add opening particular", "openParticular");
    }

    const newBook = {
      id: v4(),
      balance: 0,
      locked: false,
      open: true,
      recordType: "book",
      transactionCount: 0,
      transactions: [],
      type: "Ledger",
      closeDate: undefined,

      group: payload.group,
      linkedAccount: payload.linkedAccount,
      capital: payload.capital || false,
      subCategory: payload.subCategory,
      openDate: payload.openDate,
      name: payload.name,
    } as LedgerBook;

    return newBook;
  };
};

export const useLedgerAPI = () => {
  const { setBook, getBook } = useBookState();
  const { addBook, removeBook, updateBook } = useBookAPI();
  const { addOpeningTransaction } = useBookTransactionAPI();
  const validateNewLedger = useValidateNewLedger();

  const execute = useExecuteOperation();

  const createLedger = (payload: NewLedger): LedgerBook => {
    const book = validateNewLedger(payload);
    addBook(book);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      addOpeningTransaction(book.id, {
        amount:
          payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
        date: payload.openDate,
        type: payload.openBalance > 0 ? "CR" : "DR",
        particular: payload.openParticular,
        primaryBookType: book.type,
        primaryBook: book.id,
      });
    }

    execute();

    return book;
  };

  const removeLedger = (data: LedgerBook) => {
    if (!!!data.linkedAccount) {
      if (data.transactions.length > 0) {
      }
      removeBook(data.id);
      execute();
    }
  };

  const updateLedger = (id: string, payload: Partial<LedgerBook>) => {
    const prev = getBook(id) as LedgerBook;

    if (!!!prev.linkedAccount) {
      setBook(id, {
        ...prev,
        ...payload,
      } as LedgerBook);
      execute();
    }
  };

  const createInterestLedger = (payload: AccountBook) => {
    if (
      payload.subCategory === "Other Accounts" ||
      payload.subCategory === "Overdraft Account" ||
      payload.subCategory === "Savings Account" ||
      payload.subCategory === "Fixed Deposit" ||
      payload.subCategory === "PPF Account"
    ) {
      const { subCategory } = payload;
      const intGroup =
        subCategory === "Savings Account"
          ? "saving-accounts-interest"
          : subCategory === "Overdraft Account"
          ? "od-accounts-interest"
          : subCategory === "Other Accounts"
          ? "other-accounts-interest"
          : subCategory === "Fixed Deposit"
          ? "fd-accounts-interest"
          : undefined;
      //interest ledger
      const intLedger = createLedger({
        name: `Interest - ${payload.name}`,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        capital: undefined,
        group: intGroup,
        openBalance: undefined,
        openParticular: undefined,

        linkedAccount: payload.id,
      });

      updateBook(payload.id, {
        linkedIntLedger: intLedger.id,
      });
    }
  };

  const createTdsLedger = (payload: AccountBook) => {
    if (
      payload.subCategory === "Overdraft Account" ||
      payload.subCategory === "Savings Account" ||
      payload.subCategory === "Fixed Deposit"
    ) {
      const { subCategory } = payload;

      const tdsGroup =
        subCategory === "Savings Account"
          ? "saving-accounts-tds"
          : subCategory === "Overdraft Account"
          ? "od-accounts-tds"
          : "fd-accounts-tds";
      // TDS ledger
      const tdsLedger = createLedger({
        openBalance: undefined,
        openParticular: undefined,
        name: "TDS - " + payload.name,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        capital: undefined,
        group: tdsGroup,
        linkedAccount: payload.id,
      });

      updateBook(payload.id, {
        linkedTdsLedger: tdsLedger.id,
      });
    }
  };

  const createDepriciationLedger = (payload: AccountBook) => {
    if (payload.subCategory === "Fixed Asset") {
      const depriciationLeger = createLedger({
        name: `Depriciation - ${payload.name}`,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        capital: undefined,
        group: "fa-accounts-depriciation",
        openBalance: undefined,
        openParticular: undefined,
        linkedAccount: payload.id,
      });

      updateBook(payload.id, {
        linkedDepriciationLedger: depriciationLeger.id,
      });
    }
  };

  return {
    createLedger,
    removeLedger,
    updateLedger,
    createInterestLedger,
    createTdsLedger,
    createDepriciationLedger,
  };
};

export const useLedgerData = () => {
  const fy = useFYState();
  const ledgers = fy.books.filter((b) => b.type === "Ledger");

  return {
    ledgers,
  };
};
