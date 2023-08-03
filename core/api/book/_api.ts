"use client";

import { cleanEmpty, fireDate } from "@/schema-utils";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { useExecuteOperation } from "../state";
import { AccountBook, AccountSchema } from "./account";
import { LedgerBook, LedgerSchema } from "./ledger";
import { useBookTransactionAPI } from "./transaction";

export const BookSchema = AccountSchema.or(LedgerSchema);
export type Book = AccountBook | LedgerBook;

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

  return {
    setBook,
    getBook,
    resetBook,
    populateBook,
  };
};

export const useBookAPI = () => {
  const { setBook, getBook, resetBook } = useBookState();
  const execute = useExecuteOperation();
  const { deleteTransaction } = useBookTransactionAPI();

  const { addBookID, removeBookID } = useBookIdState();

  const addBook = (book: Book) => {
    addBookID(book.id);
    setBook(book.id, book);
  };

  const removeBook = (id: string) => {
    const data = getBook(id);
    if (data !== undefined) {
      if (data.transactions.length > 0) {
        data.transactions.forEach((t) => {
          deleteTransaction(t);
        });
      }
      resetBook(id);
      removeBookID(id);
    }
  };

  const toggleBookLock = (id: string) => {
    const prev = getBook(id);
    setBook(id, { ...prev, locked: !prev.locked });
    execute();
  };

  const removeBookGroupFromLedger = (id: string) => {
    const currentBook = getBook(id);
    if (currentBook.type === "Ledger") {
      setBook(id, { ...currentBook, group: undefined, capital: false });
      execute();
    }
  };

  const updateBook = (id: string, payload: Partial<Book>) => {
    const prev = getBook(id);
    setBook(id, {
      ...prev,
      ...payload,
    } as Book);
    execute();
  };

  const closeBook = (payload: Book) => {
    const isBalanceZero = payload.balance === 0;
    if (isBalanceZero) {
      updateBook(payload.id, {
        open: false,
        locked: true,
        closeDate: fireDate(
          payload.transactions[payload.transactionCount - 1].date
        ),
      });
    }
  };

  const reopenBook = (payload: Book) => {
    if (!!!payload.open) {
      updateBook(payload.id, {
        open: true,
        locked: false,
        closeDate: undefined,
      });
    }
  };

  return {
    toggleBookLock,
    removeBookGroupFromLedger,
    updateBook,
    addBook,
    removeBook,
    closeBook,
    reopenBook,
  };
};
