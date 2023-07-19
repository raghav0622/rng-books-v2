import { cleanEmpty } from "@/schema-utils";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { useExecuteOperation } from "../state";
import { useTransactionAPI, useTransactionRecordAPI } from "../transaction";
import {
  Book,
  NewAccount,
  NewLedger,
  useValidateNewAccount,
  useValidateNewLedger,
} from "./_schema";

export const bookIdAtom = atom<string[]>({
  key: "books",
  default: [],
});

export const useBookIdState = () => {
  const set = useSetRecoilState(bookIdAtom);
  const bookIDValue = useRecoilValue(bookIdAtom);
  const resetBookId = useResetRecoilState(bookIdAtom);

  const populateBookId = (data: string[]) => set(data);

  const addBookID = (id: string) => {
    set((books) => {
      return [...books, id];
    });
  };

  const removeBookID = (id: string) => {
    set((payload) => {
      const books = [...payload];
      const index = books.indexOf(id, 0);

      books.splice(index, 1);

      return books;
    });
  };

  return {
    addBookID,
    removeBookID,
    bookIDValue,
    populateBookId,
    resetBookId,
  };
};

export const bookAtomFamily = atomFamily<Book, string>({
  key: "book",
  default: undefined,
});

export const useBookState = () => {
  const setBook = useRecoilCallback(({ set }) => (id: string, data: Book) => {
    set(bookAtomFamily(id), cleanEmpty(data));
  });

  const getBook = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(bookAtomFamily(id)).contents as Book;
  });
  const resetBook = useRecoilCallback(({ reset }) => (id: string) => {
    reset(bookAtomFamily(id));
  });
  const populateBook = (book: Book) => setBook(book.id, book);

  return { setBook, getBook, resetBook, populateBook };
};

export const useBookAPI = () => {
  const { setBook, getBook, resetBook } = useBookState();
  const { addBookID, removeBookID } = useBookIdState();
  const { addOpeningTransaction } = useTransactionAPI();
  const validateNewLedger = useValidateNewLedger();
  const validateNewAccount = useValidateNewAccount();
  const { removeTransactionRecord } = useTransactionRecordAPI();

  const execute = useExecuteOperation();

  const createLedger = (payload: NewLedger) => {
    const book = validateNewLedger(payload);
    addBookID(book.id);
    setBook(book.id, book);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      addOpeningTransaction(book.id, {
        amount:
          payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
        date: payload.openDate,
        type: payload.openBalance > 0 ? "CR" : "DR",
        particular: payload.openParticular,
        primaryBookType: book.type,
        companyFYId: book.companyFYId,
        companyId: book.companyId,
        primaryBook: book.id,
        userId: book.userId,
      });
    }

    execute();
  };

  const createAccount = async (payload: NewAccount) => {
    const book = validateNewAccount(payload);
    addBookID(book.id);
    setBook(book.id, book);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      addOpeningTransaction(book.id, {
        amount:
          payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
        date: payload.openDate,
        type: payload.openBalance > 0 ? "CR" : "DR",
        particular: payload.openParticular,
        primaryBookType: book.type,
        companyFYId: book.companyFYId,
        companyId: book.companyId,
        primaryBook: book.id,
        userId: book.userId,
      });
    }

    execute();

    return book;
  };

  const createAdditionalLedgers = async (payload: Book) => {
    if (
      payload.type === "Account" &&
      (payload.subCategory === "Overdraft Account" ||
        payload.subCategory === "Savings Account" ||
        payload.subCategory === "Fixed Deposit")
    ) {
      //interest ledger
      createLedger({
        name: `Interest - ${payload.name}`,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        type: "Ledger",
        capital: true,
        group: undefined,
        nickName: !!payload.nickName
          ? `Interest - ${payload.nickName}`
          : undefined,
        openBalance: undefined,
        openParticular: undefined,
      });

      //TDS ledger
      // createLedger({
      //   openBalance: undefined,
      //   openParticular: undefined,
      //   name: "TDS - " + payload.name,
      //   openDate: payload.openDate,
      //   subCategory: "Ledger",
      //   type: "Ledger",
      //   capital: false,
      //   group: undefined,
      //   nickName: !!payload.nickName ? "TDS - " + payload.nickName : undefined,
      // });
    }
  };

  const removeBook = (payload: string) => {
    const data = getBook(payload);
    if (data.transactionCount !== 0) {
      data.transactions.forEach((t) => {
        removeTransactionRecord(t.id);
      });
    }

    removeBookID(payload);
    resetBook(payload);
    execute();
  };

  const removeBookGroup = (id: string) => {
    const currentBook = getBook(id);
    setBook(id, { ...currentBook, group: undefined });
    execute();
  };

  const updateBook = (id: string, payload: Partial<Book>) => {
    const prev = getBook(id);
    setBook(id, {
      ...prev,
      ...payload,
      group: Boolean(payload.group) ? payload.group : undefined,
    });
    execute();
  };

  const toggleBookLock = (id: string) => {
    const prev = getBook(id);
    setBook(id, { ...prev, locked: !prev.locked });
    execute();
  };

  return {
    createLedger,
    createAccount,
    removeBook,
    removeBookGroup,
    updateBook,
    toggleBookLock,
    createAdditionalLedgers,
  };
};
