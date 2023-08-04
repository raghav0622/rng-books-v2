"use client";

import { doc, getDoc, getFirestore } from "firebase/firestore";
import { useEffect } from "react";
import {
  atom,
  selector,
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
} from "recoil";
import { AccountsWatchSelector, useAccountAPI } from "../account";
import { Company, useCompanyStateAPI } from "../company";
import { FY } from "../fy";
import { GroupsWatchSelector, useGroupAPI } from "../group";
import { useAtomStateAPI } from "../utils";

export const SyncedFYAtom = atom<FY>({
  key: "synced-state-fy",
  default: undefined,
});

export const SyncedStateAtom = atom<boolean>({
  key: "synced-state",
  default: false,
});

export const useSyncedFYStateAPI = () => useAtomStateAPI(SyncedFYAtom);

export const useSyncStateAPI = () => {
  const [synced, setSynced] = useRecoilState(SyncedStateAtom);
  const resetSynced = useResetRecoilState(SyncedStateAtom);

  return { synced, setSynced, resetSynced };
};

export const useStateOperation = () => {
  const { setSynced } = useSyncStateAPI();

  return () => {
    setSynced(false);
  };
};

export const FYWatchSelector = selector<FY>({
  key: "fy-watch-selector",

  get({ get }) {
    const syncedFY = get(SyncedFYAtom);

    const accountData = get(AccountsWatchSelector);
    const groupData = get(GroupsWatchSelector);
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
      ...syncedFY,
      ...accountData,
      ...groupData,
    } as FY;
  },
});

export const useFYWatch = () => useRecoilValue(FYWatchSelector);

export const usePopulateAndDepopulateState = (id: string) => {
  const firestore = getFirestore();

  const {
    value: syncedFy,
    depopulateAtom: depopulateSyncedFYData,
    populateAtom: populateSyncedFYData,
  } = useSyncedFYStateAPI();

  const {
    populateAtom: populateCompany,
    depopulateAtom: depopulateCompany,
    getAtom: getCompany,
  } = useCompanyStateAPI();

  const { setSynced, resetSynced } = useSyncStateAPI();

  const {
    populateAccountIds,
    populateAccountState,
    depopulateAccountIds,
    depopulateAccountState,
  } = useAccountAPI();

  const {
    populateGroupIds,
    populateGroupState,
    depopulateGroupIds,
    depopulateGroupState,
  } = useGroupAPI();
  const fyWatch = useFYWatch();

  useEffect(() => {
    console.log(fyWatch);
  }, [fyWatch]);

  const populate = async () => {
    const docref = doc(firestore, "fy/" + id);
    const fyDB = await getDoc(docref);
    if (fyDB.exists()) {
      const fy = fyDB.data() as FY;
      const companyref = doc(firestore, "company/" + fy.companyId);
      const company = (await getDoc(companyref)).data() as Company;
      populateSyncedFYData(fy);
      populateCompany(company.id, company);
      populateAccountIds(fy.accountsIds);
      populateGroupIds(fy.groupIds);
      fy.groups.forEach((group) => populateGroupState(group.id, group));
      fy.accounts.forEach((account) =>
        populateAccountState(account.id, account)
      );
      setSynced(true);
    }
  };

  const dePopulate = () => {
    if (fyWatch.accounts.length > 0) {
      depopulateAccountIds();
      fyWatch.accounts.forEach((account) => depopulateAccountState(account.id));
    }
    if (fyWatch.groups.length > 0) {
      depopulateGroupIds();
      fyWatch.groups.forEach((group) => depopulateGroupState(group.id));
    }

    depopulateCompany(fyWatch.companyId);
    depopulateSyncedFYData();
    resetSynced();
  };

  const render =
    syncedFy !== undefined && getCompany(syncedFy.companyId) !== undefined;

  return { populate, dePopulate, render };
};
