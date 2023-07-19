import { APIError } from "@/rng-resource";
import { cleanEmpty, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import {
  atom,
  atomFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { Book, BookTransaction, useBookState } from "../book";
import { useExecuteOperation, useFYState } from "../state";
import {
  AddTransaction,
  OpeningTransactionPayload,
  Transaction,
  TransactionWithoutId,
  UpdateTranasction,
} from "./_schema";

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

export const transactionAtomFamily = atomFamily<Transaction, number>({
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
  const { setBook, getBook } = useBookState();

  const updateTransactionData = (
    id: number,
    payload: Pick<Book, "transactionCount" | "balance" | "transactions">
  ) => {
    const book = getBook(id);

    setBook(id, {
      ...book,
      ...payload,
    });
    execute();
  };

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

  const updateTransactionRecord = (
    id: number,
    payload: Partial<Transaction>
  ) => {
    const prev = get(id);
    set(id, { ...prev, ...payload });
    execute();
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

  const removeEntryInBook = (bookId: number, transactionId: number) => {
    const book = getBook(bookId);
    const transIndex = book.transactions.findIndex(
      (t) => t.id === transactionId
    );

    const newTransactions = [...book.transactions];

    if (transIndex > -1) {
      newTransactions.splice(transIndex, 1);

      updateAndRecalculateBookTransactions(bookId, newTransactions);
    }
  };

  // export const useEntryMoveUp = () => {
  //   const reCalc = useRecalculateBookData();

  //   return async (book: Book, transaction: BookEntry) => {
  //     const { transactions } = book;

  //     const currentTransactionOrder = transaction.order - 1;
  //     const prevTransactionOrder = currentTransactionOrder - 1;

  //     const newTransactions = [...transactions];

  //     const temp = newTransactions[prevTransactionOrder];
  //     newTransactions[prevTransactionOrder] =
  //       newTransactions[currentTransactionOrder];
  //     newTransactions[currentTransactionOrder] = temp;

  //     await reCalc(book, newTransactions);
  //   };
  // };

  // export const useEntryMoveDown = () => {
  //   const recalc = useRecalculateBookData();

  //   return async (book: Book, transaction: BookEntry) => {
  //     const { transactions } = book;

  //     const currentTransactionOrder = transaction.order;
  //     const prevTransactionOrder = transaction.order - 1;

  //     const newTransactions = [...transactions];

  //     const temp = newTransactions[prevTransactionOrder];
  //     newTransactions[prevTransactionOrder] =
  //       newTransactions[currentTransactionOrder];
  //     newTransactions[currentTransactionOrder] = temp;

  //     await recalc(book, newTransactions);
  //   };
  // };

  return {
    addTransactionRecord,
    removeTransactionRecord,
    removeEntryInBook,
    addEntryInBook,
    updateAndRecalculateBookTransactions,
    genTransactionDataForSecondaryBook,
    updateTransactionData,
    updateTransactionRecord,
  };
};

export const useTransactionAPI = () => {
  const {
    addTransactionRecord,
    addEntryInBook,
    genTransactionDataForSecondaryBook,
    removeEntryInBook,
    removeTransactionRecord,
    updateTransactionData,
    updateAndRecalculateBookTransactions,
    updateTransactionRecord,
  } = useTransactionRecordAPI();
  const execute = useExecuteOperation();
  const { getBook } = useBookState();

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

  const deleteTransaction = ({
    primaryBook,
    secondaryBook,
    id,
  }: BookTransaction | Transaction) => {
    removeEntryInBook(primaryBook, id);
    if (secondaryBook) {
      removeEntryInBook(secondaryBook, id);
    }

    removeTransactionRecord(id);
  };

  const updateEntryInBook = (
    previous: BookTransaction,
    payload: UpdateTranasction
  ) => {
    const { amount, date, particular, secondaryBook } = payload;

    if (previous.order !== 1 && !!!secondaryBook) {
      throw new APIError("Secondary Book Cannot be removed");
    }

    if (previous.order === 1 && !dayjs(date).isSame(fireDate(previous.date))) {
      throw new APIError("Date Cannot be changed");
    }

    const { primaryBook, secondaryBook: prevSecondaryBook, id } = previous;

    const primaryData = getBook(primaryBook);
    const primaryTransactions = primaryData.transactions;
    const primaryTransactionIndex = primaryTransactions.findIndex(
      (t) => t.id === id
    );
    const primaryTransaction =
      primaryData.transactions[primaryTransactionIndex];

    const secondaryData = getBook(primaryBook);

    const newPrimaryTransaction = cleanEmpty({
      ...primaryTransaction,
      amount: amount > 0 ? amount : -amount,
      particular: particular,
      type: amount > 0 ? "CR" : "DR",
      date,
      secondaryBook: secondaryBook || undefined,
      secondaryBookType: secondaryData.type || undefined,
    }) as BookTransaction;

    const { prevBalance, order, nextBalance, ...newPrimaryTansactionRecord } =
      newPrimaryTransaction;

    updateTransactionRecord(
      newPrimaryTransaction.id,
      newPrimaryTansactionRecord
    );

    if (dayjs(date).isSame(fireDate(previous.date))) {
      const newPrimaryTransactions = [...primaryTransactions];
      newPrimaryTransactions[primaryTransactionIndex] = newPrimaryTransaction;

      updateAndRecalculateBookTransactions(primaryBook, newPrimaryTransactions);
    } else {
      const newPrimaryTransactions = [...primaryTransactions];
      newPrimaryTransactions.splice(primaryTransactionIndex, 1);

      const indexToInsert = newPrimaryTransactions.filter(
        (t) =>
          dayjs(fireDate(t.date)).isBefore(date) ||
          dayjs(fireDate(t.date)).isSame(date)
      ).length;

      newPrimaryTransactions.splice(indexToInsert, 0, newPrimaryTransaction);

      updateAndRecalculateBookTransactions(primaryBook, newPrimaryTransactions);
    }
    if (!!secondaryBook && !!secondaryData) {
      if (Number(secondaryBook) === Number(prevSecondaryBook)) {
        if (dayjs(date).isSame(fireDate(previous.date))) {
          const secondaryTransactions = secondaryData.transactions;
          const secondaryTransactionIndex = secondaryTransactions.findIndex(
            (t) => t.id === id
          );
          const secondaryTransaction =
            secondaryTransactions[secondaryTransactionIndex];

          const newSecondaryTransaction = genTransactionDataForSecondaryBook(
            newPrimaryTransaction
          );

          const newSecondaryTransactions = [...secondaryTransactions];

          newSecondaryTransactions[secondaryTransactionIndex] = cleanEmpty({
            ...newSecondaryTransaction,
            prevBalance: 0,
            nextBalance: 0,
            order: secondaryTransaction.order,
          });

          updateAndRecalculateBookTransactions(
            secondaryBook,
            newSecondaryTransactions
          );
        } else {
          const secondaryTransactions = secondaryData.transactions;

          const secondaryTransactionIndex = secondaryTransactions.findIndex(
            (t) => t.id === id
          );

          const newSecondaryTransaction = genTransactionDataForSecondaryBook(
            newPrimaryTransaction
          );

          const newSecondaryTransactions = [...secondaryTransactions];

          newSecondaryTransactions.splice(secondaryTransactionIndex, 1);

          const secondaryIndexToInsert = newSecondaryTransactions.filter(
            (t) =>
              dayjs(fireDate(t.date)).isBefore(date) ||
              dayjs(fireDate(t.date)).isSame(date)
          ).length;

          newSecondaryTransactions.splice(secondaryIndexToInsert, 0, {
            ...newSecondaryTransaction,
            nextBalance: 0,
            prevBalance: 0,
            order: 0,
          });

          updateAndRecalculateBookTransactions(
            secondaryBook,
            newSecondaryTransactions
          );
        }
      } else {
        if (!!prevSecondaryBook) {
          removeEntryInBook(prevSecondaryBook, previous.id);
        }
        const newSecondaryEntry = genTransactionDataForSecondaryBook(
          newPrimaryTansactionRecord
        );

        addEntryInBook(secondaryBook, newSecondaryEntry);
      }
    }
    execute();
  };

  return {
    addOpeningTransaction,
    transact,
    deleteTransaction,
    updateEntryInBook,
  };
};
