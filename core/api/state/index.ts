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
import { useBookIdState, useBookState } from "../book";
import { Company, useCompanyStateAPI } from "../company";
import { FY } from "../fy";
import { useGroupIdState, useGroupMetaDataState } from "../group";
import { useTransactionIdState, useTransactionState } from "../transaction";

export const DbFyDataAtom = atom<FY>({
  key: "company-fy-data-firestore",
  default: undefined,
});

export const useDbFyDataAPI = () => {
  const [dbFy, setDbFy] = useRecoilState(DbFyDataAtom);
  const resetDbFy = useResetRecoilState(DbFyDataAtom);

  return { dbFy, setDbFy, resetDbFy };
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
    const initalFY = get(DbFyDataAtom);

    if (initalFY) {
      // const bookIds = get(bookIdAtom);
      // const books = bookIds
      //   .map((id) => get(bookAtomFamily(id)))
      //   .filter((el) => el !== undefined) as Book[];

      // const groupIds = get(groupIdAtom);
      // const groups = groupIds.map((id) => {
      //   return {
      //     ...get(groupMetaDataAtomFamily(id)),
      //     ...get(GroupSelectorFamily(id)),
      //   };
      // });
      // const transactionIds = get(transactionIdsAtom);
      // const transactions = transactionIds
      //   .map((id) => get(transactionAtomFamily(id)))
      //   .filter((el) => el !== undefined) as Transaction[];

      // const capitalBookWatch = [...groups, ...books]
      //   .filter((t) => t.capital)
      //   .map((t) => createWatch(t) as WatchBookOrGroup) as WatchBookOrGroup[];

      // const carryForwardCapital = capitalBookWatch.reduce(
      //   (partialSum, elem) => {
      //     return partialSum + elem.balance;
      //   },
      //   initalFY.capitalBackForward
      // );

      // const capital = {
      //   backForward: initalFY.,
      //   carryForward: carryForwardCapital,
      //   watch: [...capitalBookWatch],
      // } as Capital;

      return {
        ...initalFY,
        // bookIds,
        // groupIds,
        // groups,
        // books,
        // transactionIds,
        // transactions,
        // capital,
      };
    } else {
      return initalFY;
    }
  },
});

export const useFYState = () => useRecoilValue(fySelector);

export const usePopulateAndDepopulateState = () => {
  const {
    dbFy: initialFy,
    resetDbFy: resetInitialFy,
    setDbFy: setInitialFy,
  } = useDbFyDataAPI();
  const { company, setCompany, resetCompany } = useCompanyStateAPI();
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
