"use client";

import {
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  where,
} from "firebase/firestore";
import { useState } from "react";
import {
  atom,
  selector,
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
  waitForAll,
} from "recoil";
import { AccountsWatchSelector, useAccountAPI } from "../account";
import { useCurrentUserStrict } from "../auth";
import { Company, useCompanyStateAPI } from "../company";
import { FY } from "../fy";
import { GroupsWatchSelector, useGroupAPI } from "../group";
import { LedgersWatchSelector, useLedgerAPI } from "../ledger";
import { useFYResource } from "../resources";
import { useAtomStateAPI } from "../utils";
import { VoucherWatchSelector, useVoucherAPI } from "../voucher";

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

  get({ get, getCallback }) {
    const syncedFY = get(SyncedFYAtom);
    const [accountData, groupData, ledgerData, voucherData] = get(
      waitForAll([
        AccountsWatchSelector,
        GroupsWatchSelector,
        LedgersWatchSelector,
        VoucherWatchSelector,
      ])
    );

    const carryForwardCapital = ledgerData.ledgers.reduce(
      (partialSum, elem) => {
        return partialSum + elem.balance;
      },
      syncedFY?.capitalBackForward || 0
    );
    const payload = {
      ...syncedFY,
      ...accountData,
      ...groupData,
      ...ledgerData,
      ...voucherData,
      capitalCarryFoward: carryForwardCapital,
    } as FY;

    //@ts-ignore
    getCallback(({ set }) => {
      set(SyncedStateAtom, false);
    });

    return payload;
  },
});

export const useFYWatch = () => {
  const fy = useRecoilValue(FYWatchSelector);
  const { getAtom } = useCompanyStateAPI();
  const company = getAtom(fy.companyId);
  return { ...fy, company } as FY & { company: Company };
};

export const usePopulateAndDepopulateState = (id: string) => {
  const [render, setRender] = useState(false);

  const firestore = getFirestore();
  const { ref } = useFYResource();
  const user = useCurrentUserStrict();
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
    populateLedgerIds,
    populateLedgerState,
    depopulateLedgerIds,
    depopulateLedgerState,
  } = useLedgerAPI();

  const {
    populateGroupIds,
    populateGroupState,
    depopulateGroupIds,
    depopulateGroupState,
  } = useGroupAPI();

  const {
    populateVoucherIds,
    populateVoucherState,
    depopulateVoucherIds,
    depopulateVoucherState,
  } = useVoucherAPI();

  const fyWatch = useFYWatch();

  const populate = async () => {
    const docref = query(
      ref,
      where("id", "==", id),
      where("userId", "==", user.id)
    );
    const fyDB = (await getDocs(docref)).docs[0];

    if (fyDB?.exists()) {
      const fy = fyDB.data() as FY;
      const companyref = doc(firestore, "company/" + fy.companyId);
      const company = (await getDoc(companyref)).data() as Company;
      populateSyncedFYData(fy);
      populateCompany(company.id, company);
      populateAccountIds(fy.accountsIds);
      populateGroupIds(fy.groupIds);
      populateLedgerIds(fy.ledgersIds);
      populateVoucherIds(fy.transactionIds);
      fy.transactions.forEach((transaction) =>
        populateVoucherState(transaction.id, transaction)
      );
      fy.groups.forEach((group) => populateGroupState(group.id, group));
      fy.ledgers.forEach((ledger) => populateLedgerState(ledger.id, ledger));
      fy.accounts.forEach((account) =>
        populateAccountState(account.id, account)
      );
      setSynced(true);

      setRender(true);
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
    if (fyWatch.ledgers.length > 0) {
      depopulateLedgerIds();
      fyWatch.ledgers.forEach((ledger) => depopulateLedgerState(ledger.id));
    }
    if (fyWatch.transactions.length > 0) {
      depopulateVoucherIds();
      fyWatch.transactions.forEach((transaction) =>
        depopulateVoucherState(transaction.id)
      );
    }

    depopulateCompany(fyWatch.companyId);
    depopulateSyncedFYData();
    resetSynced();
  };

  const renderOpt =
    syncedFy !== undefined && getCompany(syncedFy.companyId) !== undefined;

  return { populate, dePopulate, render: render && renderOpt };
};
