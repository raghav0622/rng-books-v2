import { BookTransaction, Transaction } from "@/schema";
import { cleanEmpty } from "@/schema-utils";
import { useExecuteOperation, useFYState } from "@/state";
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

  return { addTransactionRecord, removeTransactionRecord };
};

type FirstTransactionPayload = Omit<
  Transaction,
  | "id"
  | "secondaryBook"
  | "secondaryBookType"
  | "secondaryTransactioNRef"
  | "primaryTransactionRef"
>;

export const useTransactionAPI = () => {
  const { get, set } = useBookState();
  const { addTransactionRecord } = useTransactionRecordAPI();

  const addOpeningTransaction = (
    bookId: number,
    payload: FirstTransactionPayload
  ) => {
    const book = get(bookId);

    if (book.transactionCount === 0) {
      const newTransaction = addTransactionRecord({
        ...payload,
        secondaryBook: undefined,
        secondaryBookType: undefined,
        secondaryTransactioNRef: undefined,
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

      set(bookId, {
        ...book,
        transactionCount: 1,
        balance:
          newTransaction.type === "CR"
            ? newTransaction.amount
            : -newTransaction.amount,
        transactions: [newEntry],
      });
    }
  };

  return { addFirstEntry: addOpeningTransaction };
};
