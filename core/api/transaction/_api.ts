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
import { v4 as uuidv4 } from "uuid";
import { Transaction } from "./_schema";

export const transactionIdsAtom = atom<string[]>({
  key: "transactions",
  default: [],
});

export const useTransactionIdState = () => {
  const set = useSetRecoilState(transactionIdsAtom);
  const transactionIds = useRecoilValue(transactionIdsAtom);
  const resetTransactionIds = useResetRecoilState(transactionIdsAtom);

  const addTransactionId = (id: string) => {
    set((transactions) => {
      return [...transactions, id];
    });
  };

  const removeTransactionId = (id: string) => {
    set((payload) => {
      const transactions = [...payload];
      const index = transactions.indexOf(id, 0);

      transactions.splice(index, 1);

      return transactions;
    });
  };

  const populateTransactionIds = (data: string[]) => set(data);

  return {
    addTransactionId,
    removeTransactionId,
    transactionIds,
    populateTransactionIds,
    resetTransactionIds,
  };
};

export const transactionAtomFamily = atomFamily<Transaction, string>({
  key: "transaction",
  default: undefined,
});

export const useTransactionState = () => {
  const { addTransactionId, removeTransactionId } = useTransactionIdState();

  const setTransactionRecord = useRecoilCallback(
    ({ set }) =>
      (id: string, data: Transaction) => {
        set(transactionAtomFamily(id), data);
      }
  );

  const getTransactionRecord = useRecoilCallback(
    ({ snapshot }) =>
      (id: string) => {
        return snapshot.getLoadable(transactionAtomFamily(id))
          .contents as Transaction;
      }
  );

  const resetTransactionRecord = useRecoilCallback(
    ({ reset }) =>
      (id: string) => {
        reset(transactionAtomFamily(id));
      }
  );

  const populateTransactionRecord = (data: Transaction) => {
    setTransactionRecord(data.id, data);
  };

  const addTransactionRecord = (payload: Omit<Transaction, "id">) => {
    const newId = uuidv4();

    const newTransaction = cleanEmpty({ id: newId, ...payload }) as Transaction;

    setTransactionRecord(newId, newTransaction);
    addTransactionId(newId);

    return newTransaction;
  };

  const removeTransactionRecord = (payload: string) => {
    resetTransactionRecord(payload);
    removeTransactionId(payload);
  };

  const updateTransactionRecord = (
    id: string,
    payload: Partial<Transaction>
  ) => {
    const prev = getTransactionRecord(id);
    setTransactionRecord(id, { ...prev, ...payload });
  };

  return {
    setTransactionRecord,
    getTransactionRecord,
    resetTransactionRecord,
    populateTransactionRecord,
    addTransactionRecord,
    updateTransactionRecord,
    removeTransactionRecord,
  };
};
