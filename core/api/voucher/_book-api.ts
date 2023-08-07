import { cleanEmpty, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { AccountBook, useAccountAPI } from "../account";
import { LedgerBook, useLedgerAPI } from "../ledger";
import { BookEntry, BookType, SimpleVoucher, Voucher } from "./_schema";

export type Book = AccountBook | LedgerBook;

export const useBookEntryAPI = () => {
  const { updateAccountState, getAccountState } = useAccountAPI();
  const { updateLedgerState, getLedgerState } = useLedgerAPI();

  const updateBookEntries = (
    book: Book,
    payload: Pick<
      Book,
      "transactionCount" | "balance" | "transactions" | "lastTransactionDate"
    >
  ) => {
    if (book.recordType === "account-book") {
      updateAccountState(book.id, () => ({
        ...payload,
      }));
    }
    if (book.recordType === "ledger-book") {
      updateLedgerState(book.id, () => ({
        ...payload,
      }));
    }
  };

  const recalcBookEntries = (book: Book, transactions: BookEntry[]) => {
    const newTransactions = [] as BookEntry[];

    if (transactions.length > 0) {
      transactions.forEach((val, i) => {
        const prevBalance = i === 0 ? 0 : newTransactions[i - 1].nextBalance;
        const nextBalance =
          val.type === "CR"
            ? prevBalance + val.amount
            : prevBalance - val.amount;

        newTransactions.push({
          ...val,
          serial: i + 1,
          prevBalance,
          nextBalance,
        } as BookEntry);
      });

      const payload = cleanEmpty({
        lastTransactionDate:
          newTransactions[newTransactions.length - 1].date || undefined,
        balance: newTransactions.length
          ? newTransactions[newTransactions.length - 1].nextBalance
          : 0,
        transactionCount: newTransactions.length || 0,
        transactions: newTransactions || [],
      });
      updateBookEntries(book, payload);
    } else {
      updateBookEntries(book, {
        balance: 0,
        transactionCount: 0,
        transactions: [],
        lastTransactionDate: undefined,
      });
    }
  };

  const addEntryInBook = (book: Book, transaction: Voucher) => {
    const { transactionCount, balance, transactions, lastTransactionDate } =
      book;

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
        serial: transactionCount + 1,
        prevBalance: balance,
      }) as BookEntry;

      recalcBookEntries(book, [...transactions, newTransaction]);
    } else if (dayjs(lastTransDate).isAfter(currentTransDate)) {
      const prevTransactionCount = transactions.filter(
        (t) =>
          dayjs(fireDate(t.date)).isBefore(currentTransDate) ||
          dayjs(fireDate(t.date)).isSame(currentTransDate)
      ).length;

      const newTransaction = cleanEmpty({
        ...transaction,
        nextBalance: 0,
        serial: prevTransactionCount + 1,
        prevBalance: 0,
      }) as BookEntry;

      const newTransactions = [...transactions];

      newTransactions.splice(prevTransactionCount, 0, newTransaction);

      recalcBookEntries(book, newTransactions);
    }
  };

  const removeEntryInBook = (
    bookId: string,
    bookType: BookType,
    transactionId: string
  ) => {
    const book =
      bookType === "account-book"
        ? getAccountState(bookId)
        : getLedgerState(bookId);
    const transIndex = book.transactions.findIndex(
      (t) => t.id === transactionId
    );

    const newTransactions = [...book.transactions];

    if (transIndex > -1) {
      newTransactions.splice(transIndex, 1);

      recalcBookEntries(book, newTransactions);
    }
  };

  // const moveEntryUp = (book: Book, transaction: BookTransaction) => {
  //   const { transactions } = book;

  //   const currentTransactionOrder = transaction.order - 1;
  //   const prevTransactionOrder = currentTransactionOrder - 1;

  //   const newTransactions = [...transactions];

  //   const temp = newTransactions[prevTransactionOrder];
  //   newTransactions[prevTransactionOrder] =
  //     newTransactions[currentTransactionOrder];
  //   newTransactions[currentTransactionOrder] = temp;

  //   updateAndRecalculateBookTransactions(book.id, newTransactions);
  // };

  // const moveEntryDown = (book: Book, transaction: BookTransaction) => {
  //   const { transactions } = book;

  //   const currentTransactionOrder = transaction.order;
  //   const prevTransactionOrder = transaction.order - 1;

  //   const newTransactions = [...transactions];

  //   const temp = newTransactions[prevTransactionOrder];
  //   newTransactions[prevTransactionOrder] =
  //     newTransactions[currentTransactionOrder];
  //   newTransactions[currentTransactionOrder] = temp;

  //   updateAndRecalculateBookTransactions(book.id, newTransactions);
  // };

  const updateSimpleVoucherInBook = (
    bookid: string,
    bookType: "account-book" | "ledger-book",
    voucher: SimpleVoucher
  ) => {
    const book =
      bookType === "account-book"
        ? getAccountState(bookid)
        : getLedgerState(bookid);

    const bookTransactions = book.transactions;
    const bookTransactionIndex = bookTransactions.findIndex(
      (t) => t.id === voucher.id
    );
    const bookTransaction = book.transactions[bookTransactionIndex];

    if (dayjs(bookTransaction.date).isSame(fireDate(voucher.date))) {
      const newBookTransacttions = [...bookTransactions];
      newBookTransacttions[bookTransactionIndex] = {
        ...voucher,
        serial: 1,
        nextBalance: 0,
        prevBalance: 0,
      } as BookEntry;

      recalcBookEntries(book, newBookTransacttions);
    } else {
      const newBookTransactions = [...bookTransactions];
      newBookTransactions.splice(bookTransactionIndex, 1);

      const indexToInsert = newBookTransactions.filter(
        (t) =>
          dayjs(fireDate(t.date)).isBefore(voucher.date) ||
          dayjs(fireDate(t.date)).isSame(voucher.date)
      ).length;

      newBookTransactions.splice(indexToInsert, 0, {
        ...voucher,
        serial: 1,
        nextBalance: 0,
        prevBalance: 0,
      } as BookEntry);

      recalcBookEntries(book, newBookTransactions);
    }
  };

  return {
    recalcBookEntries,
    addEntryInBook,
    removeEntryInBook,
    updateSimpleVoucherInBook,
    // updateEntryInBook,
    // moveEntryUp,
    // moveEntryDown,
  };
};

// export const useTransactionOptionAPI = () => {
//   const fy = useFYState();

//   const ledgersOpen = useMemo(
//     () => fy.books.filter((b) => b.type === "Ledger" && b.open) as LedgerBook[],
//     [fy.books.length]
//   );

//   const accountsOpen = useMemo(
//     () =>
//       fy.books.filter((b) => b.type === "Account" && b.open) as AccountBook[],
//     [fy.books.length]
//   );

//   return (payload: Book): Book[] => {
//     const isAccount = payload.type === "Account";

//     if (isAccount) {
//       const result = [
//         ...accountsOpen.filter((i) => i.id !== payload.id),
//         ...ledgersOpen.filter(
//           (l) => !!!l.linkedAccount || l.linkedAccount === payload.id
//         ),
//       ];

//       return sortBy(result, "type", "subCategory");
//     } else {
//       if (!!payload.linkedAccount) {
//         const result = sortBy(
//           [...accountsOpen.filter((i) => i.id === payload.linkedAccount)],
//           "type",
//           "subCategory"
//         );

//         return result;
//       } else {
//         const result = sortBy(
//           [
//             ...accountsOpen.filter((i) => i.id !== payload.id),
//             ...ledgersOpen.filter((l) => l.id !== payload.id),
//           ],
//           "type",
//           "subCategory"
//         );

//         return result;
//       }
//     }
//   };
// };
