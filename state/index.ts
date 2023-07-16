import {
  bookAtomFamily,
  bookIdAtom,
  useBookIdState,
  useBookState,
  useCompanyDataOnce,
  useFYDataOnce,
} from "@/core";
import {
  transactionAtomFamily,
  transactionIdsAtom,
  useTransactionIdState,
  useTransactionState,
} from "@/core/_transaction";
import { Book, Company, FY, Transaction } from "@/schema";
import { useEffect } from "react";
import { atom, selector, useRecoilState, useRecoilValue } from "recoil";

export const FYAtom = atom<FY>({
  key: "fy-state",
  default: undefined,
});

export const useFYState = () => useRecoilState(FYAtom);

export const CompanyAtom = atom<Company>({
  key: "company-state",
  default: undefined,
});

export const useCompanyState = () => useRecoilState(CompanyAtom);

export const SyncedAtom = atom<boolean>({
  key: "sync-pending",
  default: false,
});

export const useSyncedState = () => useRecoilState(SyncedAtom);

export const useExecuteOperation = () => {
  const [state, setState] = useSyncedState();

  return () => {
    setState(false);
  };
};

export const fySelector = selector<FY>({
  key: "fy-selector",
  get({ get }) {
    const base = get(FYAtom);

    const bookIds = get(bookIdAtom);
    const books = bookIds
      .map((id) => get(bookAtomFamily(id)))
      .filter((el) => el !== undefined) as Book[];

    const transactionIds = get(transactionIdsAtom);
    const transactions = transactionIds
      .map((id) => get(transactionAtomFamily(id)))
      .filter((el) => el !== undefined) as Transaction[];

    return {
      ...base,
      bookIds,
      books,
      transactionIds,
      transactions,
    };
  },
});

export const useFYValue = () => useRecoilValue(fySelector);

export const usePopulateState = (id: string) => {
  const fy = useFYDataOnce(id);
  const company = useCompanyDataOnce(fy.companyId);

  const [fyState, setFY] = useFYState();
  const [companyState, setCompany] = useCompanyState();
  const [synced, setSynced] = useSyncedState();
  const { populate: populateBookState } = useBookState();
  const { populate: populateTransactionsState } = useTransactionState();
  const { populate: populateBookID } = useBookIdState();
  const { populate: populateTransactionID } = useTransactionIdState();
  const fyValue = useFYValue();

  // useEffect(() => {
  //   console.log(fyValue);
  // }, [fyValue]);

  useEffect(() => {
    setFY(fy);

    populateBookID(fy.bookIds);

    fy.books.length > 0 && fy.books.forEach((book) => populateBookState(book));

    populateTransactionID(fy.transactionIds);

    fy.transactions.length > 0 &&
      fy.transactions.forEach((transaction) =>
        populateTransactionsState(transaction)
      );

    setSynced(true);
  }, [fy]);

  useEffect(() => {
    setCompany(company);
  }, [company]);

  if (fyState !== undefined && companyState !== undefined) {
    return true;
  }

  return false;
};
