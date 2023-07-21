import { cleanEmpty } from "@/schema-utils";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { useExecuteOperation, useFYState } from "../state";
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
    // const newGroup =
    //   data.subCategory === "Savings Account"
    //     ? "saving-accounts"
    //     : data.subCategory === "Overdraft Account"
    //     ? "od-accounts"
    //     : data.subCategory === "Fixed Asset"
    //     ? "fa-accounts"
    //     : data.subCategory === "Fixed Deposit"
    //     ? "fd-accounts"
    //     : data.group;
    // set(bookAtomFamily(id), cleanEmpty({ ...data, group: newGroup }));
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

  const createLedger = (payload: NewLedger): Book => {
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

    return book;
  };

  const createAccount = (payload: NewAccount): Book => {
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

  const createAdditionalLedgers = (payload: Book) => {
    if (payload.subCategory === "Fixed Asset") {
      const depriciationLeger = createLedger({
        name: `Depriciation - ${payload.name}`,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        type: "Ledger",
        capital: undefined,
        group: "fa-accounts-depriciation",
        nickName: !!payload.nickName
          ? `Depriciation - ${payload.nickName}`
          : undefined,
        openBalance: undefined,
        openParticular: undefined,
        linkedAccount: payload.id,
        primary: false,
      });

      updateBook(payload.id, {
        linkedDepriciationLedger: depriciationLeger.id,
      });
    }
    if (
      payload.type === "Account" &&
      (payload.subCategory === "Overdraft Account" ||
        payload.subCategory === "Savings Account" ||
        payload.subCategory === "Fixed Deposit")
    ) {
      const { subCategory } = payload;
      const intGroup =
        subCategory === "Savings Account"
          ? "saving-accounts-interest"
          : subCategory === "Overdraft Account"
          ? "od-accounts-interest"
          : "fd-accounts-interest";
      //interest ledger
      const intLedger = createLedger({
        name: `Interest - ${payload.name}`,
        openDate: payload.openDate,
        subCategory: "Volatile Ledger",
        type: "Ledger",
        capital: undefined,
        group: intGroup,
        nickName: !!payload.nickName
          ? `Interest - ${payload.nickName}`
          : undefined,
        openBalance: undefined,
        openParticular: undefined,
        linkedAccount: payload.id,
        primary: false,
      });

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
        type: "Ledger",
        capital: undefined,
        group: tdsGroup,
        nickName: !!payload.nickName ? "TDS - " + payload.nickName : undefined,
        linkedAccount: payload.id,
        primary: false,
      });

      updateBook(payload.id, {
        linkedIntLedger: intLedger.id,
        linkedTdsLedger: tdsLedger.id,
      });
    }
  };
  const removeBookBase = (payload: string) => {
    const data = getBook(payload);
    if (data.transactionCount !== 0) {
      data.transactions.forEach((t) => {
        removeTransactionRecord(t.id);
      });
    }

    removeBookID(payload);
    resetBook(payload);
  };

  const removeAccount = (data: Book) => {
    if (!!data.linkedDepriciationLedger) {
      removeBookBase(data.linkedDepriciationLedger);
    }
    if (!!data.linkedIntLedger) {
      removeBookBase(data.linkedIntLedger);
    }
    if (!!data.linkedTdsLedger) {
      removeBookBase(data.linkedTdsLedger);
    }

    removeBookBase(data.id);
  };

  const removeBook = (payload: string) => {
    const data = getBook(payload);

    if (data.type === "Account") {
      removeAccount(data);
    } else {
      removeBookBase(data.id);
    }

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

type BookDataTitle =
  | "interest"
  | "tds"
  | "saving"
  | "overdraft"
  | "cash"
  | "fd"
  | "depriciation"
  | "fixedAsset";

export const useBookDataAPI = () => {
  const fy = useFYState();

  const data: Record<BookDataTitle, Book[]> = {
    cash: fy.books.filter((b) => b.subCategory === "Cash"),
    fd: fy.books.filter((b) => b.subCategory === "Fixed Deposit"),
    fixedAsset: fy.books.filter((b) => b.subCategory === "Fixed Asset"),
    overdraft: fy.books.filter((b) => b.subCategory === "Overdraft Account"),
    saving: fy.books.filter((b) => b.subCategory === "Savings Account"),
    interest: fy.books.filter((b) => b.name.startsWith("Int")),
    tds: fy.books.filter((b) => b.name.startsWith("TDS")),
    depriciation: fy.books.filter((b) => b.name.startsWith("Depriciation")),
  };

  return data;
};
