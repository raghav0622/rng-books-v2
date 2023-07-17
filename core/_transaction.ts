import { APIError } from "@/resource";
import {
  AddTransaction,
  BookTransaction,
  OpeningTransactionPayload,
  Transaction,
  TransactionWithoutId,
} from "@/schema";
import { cleanEmpty, fireDate } from "@/schema-utils";
import { useExecuteOperation, useFYState } from "@/state";
import dayjs from "dayjs";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { useBookState } from "./_book";

export const transactionIdsAtom = atom<number[]>({
  key: "transactions",
  default: [],
});

export const useTransactionIdState = () => {
  const set = useSetRecoilState(transactionIdsAtom);
  const value = useRecoilValue(transactionIdsAtom);
  const reset = useResetRecoilState(transactionIdsAtom);

  const add = (id: number) => {
    set((transactions) => {
      return [...transactions, id];
    });
  };

  const remove = (id: number) => {
    set((payload) => {
      const transactions = [...payload];
      const index = transactions.indexOf(id, 0);

      transactions.splice(index, 1);

      return transactions;
    });
  };

  const populate = (data: number[]) => set(data);

  return { add, remove, value, populate, reset };
};

export const transactionAtomFamily = atomFamily<
  Transaction | undefined,
  number
>({
  key: "transaction",
  default: undefined,
});

export const useTransactionState = () => {
  const set = useRecoilCallback(
    ({ set }) =>
      (id: number, data: Transaction) => {
        set(transactionAtomFamily(id), data);
      }
  );

  const get = useRecoilCallback(({ snapshot }) => (id: number) => {
    return snapshot.getLoadable(transactionAtomFamily(id))
      .contents as Transaction;
  });

  const reset = useRecoilCallback(({ reset }) => (id: number) => {
    reset(transactionAtomFamily(id));
  });

  const populate = (data: Transaction) => {
    set(data.id, data);
  };

  return { set, get, reset, populate };
};

export const useTransactionRecordAPI = () => {
  const fy = useFYState();
  const { set, get, reset } = useTransactionState();
  const { add, remove } = useTransactionIdState();
  const execute = useExecuteOperation();
  const { getBook, updateTransactionData } = useBookState();

  const addTransactionRecord = (payload: Omit<Transaction, "id">) => {
    const newId =
      fy.transactions.length === 0
        ? 1
        : fy.transactions[fy.transactions.length - 1].id + 1;

    const newTransaction = cleanEmpty({ id: newId, ...payload }) as Transaction;

    set(newId, newTransaction);
    add(newId);

    execute();

    return newTransaction;
  };

  const removeTransactionRecord = (payload: number) => {
    reset(payload);
    remove(payload);
  };

  const genTransactionDataForSecondaryBook = (
    entry: Transaction
  ): Transaction => {
    if (entry.secondaryBook === undefined) {
      throw new Error("Secondary book should be defined");
    }

    const primaryBook = getBook(entry.primaryBook);
    const secondaryBook = getBook(entry.secondaryBook);

    const primaryType = primaryBook.type;
    const secondaryType = secondaryBook && secondaryBook.type;

    if (primaryType === "Account" && secondaryType === "Ledger") {
      return entry;
    } else if (
      (primaryType === "Account" && secondaryType === "Account") ||
      (primaryType === "Ledger" && secondaryType === "Ledger")
    ) {
      return {
        ...entry,
        primaryBook: secondaryBook.id,
        secondaryBook: primaryBook.id,
        type: entry.type === "CR" ? "DR" : "CR",
      } as Transaction;
    }
    return entry;
  };

  const updateAndRecalculateBookTransactions = (
    book: number,
    transactions: BookTransaction[]
  ) => {
    const newTransactions = [] as BookTransaction[];

    transactions.forEach((val, i) => {
      const prevBalance = i === 0 ? 0 : newTransactions[i - 1].nextBalance;
      const nextBalance =
        val.type === "CR" ? prevBalance + val.amount : prevBalance - val.amount;

      newTransactions.push({
        ...val,
        order: i + 1,
        prevBalance,
        nextBalance,
      } as BookTransaction);
    });

    updateTransactionData(book, {
      balance: newTransactions.length
        ? newTransactions[newTransactions.length - 1].nextBalance
        : 0,
      transactionCount: newTransactions.length,
      transactions: newTransactions,
    });
  };

  const addEntryInBook = (id: number, transaction: Transaction) => {
    const book = getBook(id);
    const { transactionCount, balance, transactions } = book;

    const lastTransaction = transactions[transactions.length - 1];
    const lastTransDate =
      lastTransaction !== undefined
        ? fireDate(lastTransaction.date)
        : undefined;
    const currentTransDate = transaction.date;

    if (
      (lastTransDate && dayjs(lastTransDate).isBefore(currentTransDate)) ||
      transactionCount === 0 ||
      dayjs(lastTransDate).isSame(currentTransDate)
    ) {
      const nextBalance =
        transaction.type === "CR"
          ? balance + transaction.amount
          : balance - transaction.amount;

      const newTransaction = cleanEmpty({
        ...transaction,
        nextBalance,
        order: transactionCount + 1,
        prevBalance: balance,
      }) as BookTransaction;

      updateAndRecalculateBookTransactions(book.id, [
        ...transactions,
        newTransaction,
      ]);
    } else if (dayjs(lastTransDate).isAfter(currentTransDate)) {
      const prevTransactionCount = transactions.filter(
        (t) =>
          dayjs(fireDate(t.date)).isBefore(currentTransDate) ||
          dayjs(fireDate(t.date)).isSame(currentTransDate)
      ).length;

      const newTransaction = cleanEmpty({
        ...transaction,
        nextBalance: 0,
        order: prevTransactionCount + 1,
        prevBalance: 0,
      }) as BookTransaction;

      const newTransactions = [...transactions];

      newTransactions.splice(prevTransactionCount, 0, newTransaction);

      updateAndRecalculateBookTransactions(book.id, newTransactions);
    }
  };

  return {
    addTransactionRecord,
    removeTransactionRecord,
    addEntryInBook,
    updateAndRecalculateBookTransactions,
    genTransactionDataForSecondaryBook,
  };
};
export const useTransactionAPI = () => {
  const { getBook, updateTransactionData } = useBookState();
  const {
    addTransactionRecord,
    addEntryInBook,
    genTransactionDataForSecondaryBook,
  } = useTransactionRecordAPI();
  const execute = useExecuteOperation();

  const addOpeningTransaction = (
    bookId: number,
    payload: OpeningTransactionPayload
  ) => {
    const book = getBook(bookId);

    if (book.transactionCount === 0) {
      const newTransaction = addTransactionRecord({
        ...payload,
        secondaryBook: undefined,
        secondaryBookType: undefined,
        secondaryTransactionRef: undefined,
        primaryTransactionRef: undefined,
      });

      const newEntry = {
        ...newTransaction,
        nextBalance:
          newTransaction.type === "CR"
            ? newTransaction.amount
            : -newTransaction.amount,
        prevBalance: 0,
        order: 1,
      } as BookTransaction;

      updateTransactionData(bookId, {
        transactionCount: 1,
        balance:
          newTransaction.type === "CR"
            ? newTransaction.amount
            : -newTransaction.amount,
        transactions: [newEntry],
      });
    }
  };

  const transact = (entry: AddTransaction) => {
    const primaryBook = getBook(entry.primaryBook);

    if (!entry.secondaryBook) {
      throw new APIError("Please Link a book to transact", "secondaryBook");
    }

    const secondaryBook = getBook(entry.secondaryBook);

    const primaryType = primaryBook.type;
    const secondaryType = secondaryBook.type;

    const payload = cleanEmpty({
      companyFYId: primaryBook.companyFYId,
      amount: entry.amount,
      companyId: primaryBook.companyId,
      date: entry.date,
      primaryBook: primaryBook.id,
      primaryBookType: primaryType,
      type: entry.type,
      userId: primaryBook.userId,
      particular: entry.particular,
      primaryTransactionRef: entry.primaryTransactionRef,
      secondaryBook: secondaryBook.id,
      secondaryBookType: secondaryType,
      secondaryTransactionRef: entry.secondaryTransactionRef,
    }) as TransactionWithoutId;

    if (primaryType === "Account" && secondaryType === "Ledger") {
      const transaction = addTransactionRecord(payload);
      addEntryInBook(primaryBook.id, transaction);
      addEntryInBook(
        secondaryBook.id,
        genTransactionDataForSecondaryBook(transaction)
      );
    } else if (primaryType === "Ledger" && secondaryType === "Account") {
      const transaction = addTransactionRecord(
        cleanEmpty({
          ...payload,
          primaryBook: secondaryBook.id,
          secondaryBook: primaryBook.id,
        })
      );
      addEntryInBook(primaryBook.id, transaction);
      addEntryInBook(
        secondaryBook.id,
        genTransactionDataForSecondaryBook(transaction)
      );
    } else if (
      (primaryType === "Ledger" && secondaryType === "Ledger") ||
      (primaryType === "Account" && secondaryType === "Account")
    ) {
      const transaction = addTransactionRecord(payload);

      addEntryInBook(primaryBook.id, transaction);
      addEntryInBook(
        secondaryBook.id,
        genTransactionDataForSecondaryBook(transaction)
      );
    }

    execute();
  };

  return { addOpeningTransaction, transact };
};
