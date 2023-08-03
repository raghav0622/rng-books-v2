"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { v4 as uuidv4 } from "uuid";
import { useExecuteOperation, useFYState } from "../../state";
import { useBookAPI, useBookState } from "../_api";
import { AccountBook } from "../account";
import { LedgerBook, NewLedger } from "./_schema";

export const useValidateNewLedger = () => {
  const { ledgers } = useLedgerData();
  const fy = useFYState();
  return (payload: NewLedger) => {
    const capital = Boolean(payload.group === "capital");

    if (ledgers.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Book Name already in use!");
    }

    const newBook = {
      id: uuidv4(),

      type: "Ledger",
      recordType: "book",

      name: payload.name,

      group: capital ? undefined : payload.group,
      capital: capital,

      linkedAccount: payload.linkedAccount,

      open: true,
      openDate: fireDate(fy.fyStart),
      closeDate: undefined,

      locked: false,

      balance: 0,
      transactionCount: 0,
      transactions: [],
    } as LedgerBook;

    return newBook;
  };
};

export const useLedgerAPI = () => {
  const { setBook, getBook } = useBookState();
  const { addBook, removeBook, updateBook } = useBookAPI();
  const validateNewLedger = useValidateNewLedger();

  const execute = useExecuteOperation();

  const createLedger = (payload: NewLedger): LedgerBook => {
    const book = validateNewLedger(payload);
    addBook(book);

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
    const capital = Boolean(payload.group === "capital");

    if (!!!prev.linkedAccount) {
      setBook(id, {
        ...prev,
        ...payload,
        group: capital ? undefined : payload.group,
        capital: capital,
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
      //interest ledger
      const intLedger = createLedger({
        name: `Interest - ${payload.name}`,
        group: "capital",

        linkedAccount: payload.id,
      });

      updateBook(payload.id, {
        linkedIntLedger: intLedger.id,
      });
    }
  };

  const createDepriciationLedger = (payload: AccountBook) => {
    if (payload.subCategory === "Fixed Asset") {
      const depriciationLeger = createLedger({
        name: `Depriciation - ${payload.name}`,
        group: "capital",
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
