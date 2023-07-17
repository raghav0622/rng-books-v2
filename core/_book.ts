import { Book, NewBook, useValidateNewBook } from "@/schema";
import { useExecuteOperation } from "@/state";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { useTransactionAPI, useTransactionRecordAPI } from "./_transaction";

export const bookIdAtom = atom<number[]>({
  key: "books",
  default: [],
});

export const useBookIdState = () => {
  const set = useSetRecoilState(bookIdAtom);
  const value = useRecoilValue(bookIdAtom);
  const reset = useResetRecoilState(bookIdAtom);

  const populate = (data: number[]) => set(data);

  const add = (id: number) => {
    set((books) => {
      return [...books, id];
    });
  };

  const remove = (id: number) => {
    set((payload) => {
      const books = [...payload];
      const index = books.indexOf(id, 0);

      books.splice(index, 1);

      return books;
    });
  };

  return { add, remove, value, populate, reset };
};

export const bookAtomFamily = atomFamily<Book | undefined, number>({
  key: "book",
  default: undefined,
});

export const useBookState = () => {
  const set = useRecoilCallback(({ set }) => (id: number, data: Book) => {
    set(bookAtomFamily(id), data);
  });

  const get = useRecoilCallback(({ snapshot }) => (id: number) => {
    return snapshot.getLoadable(bookAtomFamily(id)).contents as Book;
  });
  const reset = useRecoilCallback(({ reset }) => (id: number) => {
    reset(bookAtomFamily(id));
  });
  const populate = (book: Book) => set(book.id, book);

  return { set, get, reset, populate };
};

export const useBookAPI = () => {
  const { set, get, reset } = useBookState();
  const { add: addBookId, remove: removeBookId } = useBookIdState();
  const { addFirstEntry } = useTransactionAPI();
  const validateNewBook = useValidateNewBook();
  const { removeTransactionRecord } = useTransactionRecordAPI();

  // const link = useLinkGroup();
  // const linkCapital = useLinkCapital();

  const execute = useExecuteOperation();

  const create = async (payload: NewBook) => {
    const book = await validateNewBook(payload);
    addBookId(book.id);
    set(book.id, book);

    // step 4 - first entry if any
    if (payload.openBalance && payload.openParticular) {
      addFirstEntry(book.id, {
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
    // const firstEntry = {
    //   ...newTransaction,
    //   nextBalance: payload.openBalance,
    //   prevBalance: 0,
    //   order: 1,
    // } as BookEntry;

    // if (createdBook.group && createdBook.group !== "") {
    // await link(createdBook.group, {
    //   id: createdBook.id,
    //   name: createdBook.name,
    //   balance: payload.openBalance || 0,
    //   recordType: "book",
    //   nickName: createdBook.nickName || "",
    // });
    // }

    // if (createdBook.capital) {
    //   await linkCapital({
    //     id: createdBook.id,
    //     name: createdBook.name,
    //     balance: payload.openBalance || 0,
    //     recordType: "book",
    //     nickName: createdBook.nickName || "",
    //   });
    // }

    execute();
  };

  const remove = async (payload: number) => {
    const data = get(payload);
    if (data.transactionCount !== 0) {
      data.transactions.forEach((t) => {
        removeTransactionRecord(t.id);
      });
    }

    removeBookId(payload);
    reset(payload);
    execute();
  };

  return { create, remove };
};
