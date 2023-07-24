import { APIError } from "@/rng-resource";
import { cleanEmpty, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { sortBy } from "lodash";
import { useMemo } from "react";
import { useExecuteOperation, useFYState } from "../../state";
import {
  AddTransaction,
  OpeningTransactionPayload,
  Transaction,
  TransactionWithoutId,
  UpdateTranasction,
  useTransactionState,
} from "../../transaction";
import { Book, useBookState } from "../_api";
import { AccountBook } from "../account";
import { BookTransaction } from "../base";
import { LedgerBook } from "../ledger";

export const useBookTransactionAPI = () => {
  const execute = useExecuteOperation();
  const { getBook, setBook } = useBookState();
  const {
    removeTransactionRecord,
    addTransactionRecord,
    updateTransactionRecord,
  } = useTransactionState();

  const updateBookTransactionData = (
    id: string,
    payload: Pick<Book, "transactionCount" | "balance" | "transactions">
  ) => {
    const book = getBook(id);

    setBook(id, {
      ...book,
      ...payload,
    });
    execute();
  };
  const genTransactionDataForSecondaryBook = (
    entry: Transaction
  ): Transaction => {
    if (!!!entry.secondaryBook) {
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
    book: string,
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

    updateBookTransactionData(book, {
      balance: newTransactions.length
        ? newTransactions[newTransactions.length - 1].nextBalance
        : 0,
      transactionCount: newTransactions.length,
      transactions: newTransactions,
    });
    execute();
  };

  const addEntryInBook = (id: string, transaction: Transaction) => {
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
    execute();
  };

  const removeEntryInBook = (bookId: string, transactionId: string) => {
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

  const addOpeningTransaction = (
    bookId: string,
    payload: OpeningTransactionPayload
  ) => {
    const book = getBook(bookId);

    if (book.transactionCount === 0) {
      const newTransaction = addTransactionRecord({
        amount: payload.amount < 0 ? -payload.amount : payload.amount,
        date: payload.date,
        primaryBook: book.id,
        primaryBookType: book.type,
        type: payload.amount < 0 ? "DR" : "CR",
        particular: payload.particular,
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

      updateBookTransactionData(bookId, {
        transactionCount: 1,
        balance:
          newTransaction.type === "CR"
            ? newTransaction.amount
            : -newTransaction.amount,
        transactions: [newEntry],
      });
    }
    execute();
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
      amount: entry.amount,
      date: entry.date,
      primaryBook: primaryBook.id,
      primaryBookType: primaryType,
      type: entry.type,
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
    execute();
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
    genTransactionDataForSecondaryBook,
    updateAndRecalculateBookTransactions,
    addEntryInBook,
    removeEntryInBook,
    addOpeningTransaction,
    transact,
    deleteTransaction,
    updateEntryInBook,
  };
};

export const useTransactionOptionAPI = () => {
  const fy = useFYState();

  const ledgersOpen = useMemo(
    () => fy.books.filter((b) => b.type === "Ledger" && b.open) as LedgerBook[],
    [fy.books.length]
  );

  const accountsOpen = useMemo(
    () =>
      fy.books.filter((b) => b.type === "Account" && b.open) as AccountBook[],
    [fy.books.length]
  );

  return (payload: Book): Book[] => {
    const isAccount = payload.type === "Account";

    if (isAccount) {
      const result = [
        ...accountsOpen.filter((i) => i.id !== payload.id),
        ...ledgersOpen.filter(
          (l) =>
            l.linkedAccount === payload.id ||
            !!!l.linkedAccount ||
            l.group === "fd-accounts-interest"
        ),
      ];

      return result;
    } else {
      if (!!payload.linkedAccount) {
        const result = sortBy(
          [...accountsOpen.filter((i) => i.id === payload.linkedAccount)],
          "type",
          "subCategory"
        );

        return result;
      } else {
        const result = sortBy(
          [
            ...accountsOpen.filter((i) => i.id !== payload.id),
            ...ledgersOpen.filter((l) => l.id !== payload.id),
          ],
          "type",
          "subCategory"
        );

        return result;
      }
    }
  };
};
