"use client";

import { doc, getDoc } from "firebase/firestore";
import { useEffect } from "react";
import { useFirestore } from "reactfire";
import {
  atom,
  selector,
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
} from "recoil";
import {
  Book,
  bookAtomFamily,
  bookIdAtom,
  useBookIdState,
  useBookState,
} from "../book";
import { Capital } from "../capital";
import { WatchBookOrGroup, createWatch } from "../common";
import { Company } from "../company";
import { FY } from "../fy";
import {
  GroupSelectorFamily,
  groupIdAtom,
  groupMetaDataAtomFamily,
  useGroupIdState,
  useGroupMetaDataState,
} from "../group";
import {
  Transaction,
  transactionAtomFamily,
  transactionIdsAtom,
  useTransactionIdState,
  useTransactionState,
} from "../transaction";

export const InitalFYAtom = atom<FY>({
  key: "initial-fy-state",
  default: undefined,
});

export const useInitialFYState = () => {
  const [initialFy, setInitialFy] = useRecoilState(InitalFYAtom);
  const resetInitialFy = useResetRecoilState(InitalFYAtom);

  return { initialFy, setInitialFy, resetInitialFy };
};

export const CompanyAtom = atom<Company>({
  key: "company-state",
  default: undefined,
});

export const useCompanyState = () => {
  const [company, setCompany] = useRecoilState(CompanyAtom);
  const resetCompany = useResetRecoilState(CompanyAtom);

  return { company, setCompany, resetCompany };
};

export const SyncedStateAtom = atom<boolean>({
  key: "synced-state",
  default: false,
});

export const useSyncedState = () => {
  const [synced, setSynced] = useRecoilState(SyncedStateAtom);
  const resetSynced = useResetRecoilState(SyncedStateAtom);

  return { synced, setSynced, resetSynced };
};

export const useExecuteOperation = () => {
  const { synced, setSynced } = useSyncedState();

  return () => {
    setSynced(false);
  };
};

export const fySelector = selector<FY>({
  key: "fy-selector",

  get({ get }) {
    const initalFY = get(InitalFYAtom);

    if (initalFY) {
      const bookIds = get(bookIdAtom);
      const books = bookIds
        .map((id) => get(bookAtomFamily(id)))
        .filter((el) => el !== undefined) as Book[];

      const groupIds = get(groupIdAtom);
      const groups = groupIds.map((id) => {
        return {
          ...get(groupMetaDataAtomFamily(id)),
          ...get(GroupSelectorFamily(id)),
        };
      });
      const transactionIds = get(transactionIdsAtom);
      const transactions = transactionIds
        .map((id) => get(transactionAtomFamily(id)))
        .filter((el) => el !== undefined) as Transaction[];

      const capitalBookWatch = [...groups, ...books]
        .filter((t) => t.capital)
        .map((t) => createWatch(t) as WatchBookOrGroup) as WatchBookOrGroup[];

      const carryForwardCapital = capitalBookWatch.reduce(
        (partialSum, elem) => {
          return partialSum + elem.balance;
        },
        initalFY.capital.backForward
      );

      const capital = {
        backForward: initalFY.capital.backForward,
        carryForward: carryForwardCapital,
        watch: [...capitalBookWatch],
      } as Capital;

      return {
        ...initalFY,
        bookIds,
        groupIds,
        groups,
        books,
        transactionIds,
        transactions,
        capital,
      };
    } else {
      return initalFY;
    }
  },
});

export const useFYState = () => useRecoilValue(fySelector);

export const usePopulateAndDepopulateState = () => {
  const { initialFy, resetInitialFy, setInitialFy } = useInitialFYState();
  const { company, setCompany, resetCompany } = useCompanyState();
  const { setSynced, resetSynced } = useSyncedState();
  const { populateBook: populateBookState, resetBook: resetBook } =
    useBookState();
  const { populateTransactionRecord, resetTransactionRecord } =
    useTransactionState();
  const { populateBookId: populateBookID, resetBookId: resetBookID } =
    useBookIdState();
  const {
    populateTransactionIds: populateTransactionID,
    resetTransactionIds: resetTransID,
  } = useTransactionIdState();
  const firestore = useFirestore();
  const fy = useFYState();
  const { populateGroupId, resetGroupId } = useGroupIdState();
  const {
    populateGroupMetaData: populateGroup,
    resetGroupMetaData: resetGroup,
  } = useGroupMetaDataState();

  useEffect(() => {
    // console.log(fy);
  }, [fy]);

  const populate = async (id: string) => {
    const docref = doc(firestore, "fy/" + id);
    const fyDB = await getDoc(docref);

    if (fyDB.exists()) {
      const fy = fyDB.data() as FY;
      const companyref = doc(firestore, "company/" + fy.companyId);
      const comapnyDB = (await getDoc(companyref)).data() as Company;

      setInitialFy(fy);
      setCompany(comapnyDB);

      populateBookID(fy.bookIds);

      fy.books.length > 0 &&
        fy.books.forEach((book) => populateBookState(book));

      populateTransactionID(fy.transactionIds);

      populateGroupId(fy.groupIds);

      fy.groups.length > 0 &&
        fy.groups.forEach((group) => populateGroup(group));

      fy.transactions.length > 0 &&
        fy.transactions.forEach((transaction) =>
          populateTransactionRecord(transaction)
        );

      setSynced(true);
    }
  };

  const dePopulate = () => {
    if (fy) {
      if (fy.books.length > 0) {
        fy.books.forEach((b) => resetBook(b.id));
      }
      if (fy.groups.length > 0) {
        fy.groups.forEach((b) => resetGroup(b.id));
      }
      if (fy.transactions.length > 0) {
        fy.transactions.forEach((b) => resetTransactionRecord(b.id));
      }
      resetGroupId();
      resetBookID();
      resetTransID();
      resetInitialFy();
      resetCompany();
      resetSynced();
    }
  };

  const render = initialFy !== undefined && company !== undefined;

  return { populate, render, dePopulate };
};
