"use client";

import "@/core/recoil-react-compat";
import { doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { useFirestore } from "reactfire";
import {
  atom,
  selector,
  useRecoilCallback,
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
  waitForAll,
} from "recoil";
import {
  AccountsIdAtom,
  AccountsWatchSelector,
  useAccountAPI,
} from "../account";
import { useCurrentUserStrict } from "../auth";
import { Company, useCompanyStateAPI } from "../company";
import { FY } from "../fy";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  GroupsIdAtom,
  GroupsWatchSelector,
  normalizeGroups,
  useGroupAPI,
} from "../group";
import { LedgersIdAtom, LedgersWatchSelector, useLedgerAPI } from "../ledger";
import { useFYResource } from "../resources";
import { useAtomStateAPI } from "../utils";
import {
  VoucherWatchSelector,
  VouchersIdAtom,
  useVoucherAPI,
} from "../voucher/_api";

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
  const firestore = useFirestore();
  const { ref } = useFYResource();
  const user = useCurrentUserStrict();
  const {
    depopulateAtom: depopulateSyncedFYData,
    populateAtom: populateSyncedFYData,
  } = useSyncedFYStateAPI();

  const { populateAtom: populateCompany, depopulateAtom: depopulateCompany } =
    useCompanyStateAPI();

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

  const populate = async (isCurrent: () => boolean = () => true) => {
    const docref = query(
      ref,
      where("id", "==", id),
      where("userId", "==", user.id)
    );
    const fyDB = (await getDocs(docref)).docs[0];

    if (!isCurrent() || !fyDB?.exists()) {
      return false;
    }

    const fy = fyDB.data() as FY;
    const companySnap = await getDoc(doc(firestore, "company/" + fy.companyId));

    if (!isCurrent()) {
      return false;
    }

    const company = companySnap.data() as Company | undefined;

    if (!company?.id) {
      return false;
    }

    const groups = normalizeGroups(fy.groups || []);
    const ledgers = (fy.ledgers || []).map((ledger) => ({
      ...ledger,
      group:
        ledger.group === BALANCE_SHEET_GROUP_ID || !ledger.group
          ? CAPITAL_ACCOUNT_GROUP_ID
          : ledger.group,
    }));
    const accounts = (fy.accounts || []).map((account) => ({
      ...account,
      group:
        account.group === CAPITAL_ACCOUNT_GROUP_ID || !account.group
          ? BALANCE_SHEET_GROUP_ID
          : account.group,
    }));

    populateSyncedFYData(fy);
    populateCompany(company.id, company);
    populateAccountIds(accounts.map((account) => account.id));
    populateGroupIds(groups.map((group) => group.id));
    populateLedgerIds(ledgers.map((ledger) => ledger.id));
    populateVoucherIds(fy.transactionIds || []);
    (fy.transactions || []).forEach((transaction) =>
      populateVoucherState(transaction.id, transaction)
    );
    groups.forEach((group) => populateGroupState(group.id, group));
    ledgers.forEach((ledger) => populateLedgerState(ledger.id, ledger));
    accounts.forEach((account) => populateAccountState(account.id, account));
    setSynced(true);

    return true;
  };

  const dePopulate = useRecoilCallback(
    ({ snapshot }) =>
      () => {
        const readIds = (idsAtom: typeof AccountsIdAtom) =>
          snapshot.getLoadable(idsAtom).valueMaybe() ?? [];

        readIds(AccountsIdAtom).forEach((accountId) =>
          depopulateAccountState(accountId)
        );
        depopulateAccountIds();

        readIds(LedgersIdAtom).forEach((ledgerId) =>
          depopulateLedgerState(ledgerId)
        );
        depopulateLedgerIds();

        readIds(GroupsIdAtom).forEach((groupId) =>
          depopulateGroupState(groupId)
        );
        depopulateGroupIds();

        readIds(VouchersIdAtom).forEach((voucherId) =>
          depopulateVoucherState(voucherId)
        );
        depopulateVoucherIds();

        const fy = snapshot.getLoadable(SyncedFYAtom).valueMaybe();
        if (fy?.companyId) {
          depopulateCompany(fy.companyId);
        }
        depopulateSyncedFYData();
        resetSynced();
      },
    [
      depopulateAccountIds,
      depopulateAccountState,
      depopulateCompany,
      depopulateGroupIds,
      depopulateGroupState,
      depopulateLedgerIds,
      depopulateLedgerState,
      depopulateSyncedFYData,
      depopulateVoucherIds,
      depopulateVoucherState,
      resetSynced,
    ]
  );

  return { populate, dePopulate };
};
