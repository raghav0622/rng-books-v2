import { Book, NewBook, useValidateNewBook } from "@/schema";
import { useExecuteOperation, useFYValue } from "@/state";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useSetRecoilState,
} from "recoil";

export const bookIdAtom = atom<string[]>({
  key: "books",
  default: [],
});

export const useBookIdAPI = () => {
  const setBookID = useSetRecoilState(bookIdAtom);
  const value = useRecoilValue(bookIdAtom);
  const addBook = (id: string) => {
    setBookID((books) => {
      return [...books, id];
    });
  };

  return { addBook, value };
};

export const bookAtomFamily = atomFamily<Book, string>({
  key: "book",
  default: undefined,
});

export const useSetBookState = () =>
  useRecoilCallback(({ set }) => (data: Book) => {
    set(bookAtomFamily(data.id), data);
  });

export const useBookValue = () =>
  useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(bookAtomFamily(id)).contents as Book;
  });

export const useBookAPI = () => {
  const set = useSetBookState();
  const get = useBookValue();
  const fy = useFYValue();
  const { addBook } = useBookIdAPI();
  // const link = useLinkGroup();
  // const addTransRecord = useAddTransactionRecord();
  // const linkCapital = useLinkCapital();

  const validateNewBook = useValidateNewBook();

  const execute = useExecuteOperation();

  const isExisting = (book: Book) =>
    Boolean(fy.bookIds.filter((id) => id === book.id).length > 0);

  const populateBookState = (book: Book) => {
    if (!isExisting(book)) {
      addBook(book.id);
      set(book);
    }
  };

  const create = async (payload: NewBook) => {
    const book = await validateNewBook(payload);
    addBook(book.id);
    set(book);

    execute();

    // step 4 - first entry if any
    // if (payload.openBalance && payload.openParticular) {
    // const newTransaction = await addTransRecord({
    //   amount:
    //     payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
    //   date: payload.openDate,
    //   type: payload.openBalance > 0 ? "CR" : "DR",
    //   primaryParticular: payload.openParticular,
    //   remark: "",
    //   secondaryBook: "",
    //   secondaryParticular: "",
    //   companyFYId: createdBook.companyFYId,
    //   companyId: createdBook.companyId,
    //   primaryBook: createdBook.id,
    //   userId: createdBook.userId,
    // });
    // const firstEntry = {
    //   ...newTransaction,
    //   nextBalance: payload.openBalance,
    //   prevBalance: 0,
    //   order: 1,
    // } as BookEntry;
    // updateDoc(bookRef, {
    //   transactions: arrayUnion(firstEntry),
    //   transactionCount: 1,
    //   balance: payload.openBalance,
    // });
    // }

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
  };

  return { create, populateBookState };
};
