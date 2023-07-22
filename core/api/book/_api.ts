"use client";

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
import { useTransactionState } from "../transaction";
import { AccountBook, AccountSchema } from "./account";
import { LedgerBook, LedgerSchema } from "./ledger";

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
  const { addBookID, removeBookID } = useBookIdState();
  const { removeTransactionRecord } = useTransactionState();
  const setBook = useRecoilCallback(({ set }) => (id: string, data: Book) => {
    set(bookAtomFamily(id), cleanEmpty(data));
  });

  const getBook = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(bookAtomFamily(id)).contents as Book;
  });

  const resetBook = useRecoilCallback(({ reset }) => (id: string) => {
    reset(bookAtomFamily(id));
  });

  const addBook = (book: Book) => {
    addBookID(book.id);
    setBook(book.id, book);
  };

  const removeBook = (id: string) => {
    const data = getBook(id);
    if (data !== undefined) {
      if (data.transactionCount !== 0) {
        data.transactions.forEach((t) => {
          removeTransactionRecord(t.id);
        });
      }
      resetBook(id);
      removeBookID(id);
    }
  };

  const populateBook = (book: Book) => setBook(book.id, book);

  const updateBookTransactionData = (
    id: string,
    payload: Pick<Book, "transactionCount" | "balance" | "transactions">
  ) => {
    const book = getBook(id);

    setBook(id, {
      ...book,
      ...payload,
    });
  };

  return {
    setBook,
    getBook,
    resetBook,
    populateBook,
    addBook,
    removeBook,
    updateBookTransactionData,
  };
};

export const useBookAPI = () => {
  const { setBook, getBook } = useBookState();
  const execute = useExecuteOperation();

  const toggleBookLock = (id: string) => {
    const prev = getBook(id);
    setBook(id, { ...prev, locked: !prev.locked });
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
    } as Book);
    execute();
  };

  return {
    toggleBookLock,
    removeBookGroup,
    updateBook,
  };
};
