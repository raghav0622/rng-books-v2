import { APIError } from "@/rng-resource";
import { atom, atomFamily, selector, useRecoilValue } from "recoil";
import { v4 } from "uuid";
import { FY } from "../fy";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import { CreateGroupPayload, Group } from "./_schema";

export const GroupsIdAtom = atom<string[]>({
  key: "groups-id",
  default: [],
});

export const GroupsAtomFamily = atomFamily<Group, string>({
  key: "group",
  default: undefined,
});

export const GroupsWatchSelector = selector<Pick<FY, "groupIds" | "groups">>({
  key: "fy-groups-data",
  get({ get }) {
    const ids = get(GroupsIdAtom);
    const groups = ids.map((id) => get(GroupsAtomFamily(id)));

    return {
      groupIds: ids,
      groups,
    };
  },
});

export const useGroupsList = () => {
  const data = useRecoilValue(GroupsWatchSelector);

  return data;
};

export const useValidateNewGroup = () => {
  const { groups } = useGroupsList();

  const isGroupName = (name: string) => {
    return Boolean(groups.filter((val) => val.name === name).length === 0);
  };

  return (payload: CreateGroupPayload) => {
    if (!isGroupName(payload.name)) {
      throw new APIError("Group Name already in use!");
    }

    const newGroup = {
      group: payload.group,
      id: v4(),
      name: payload.name,
      recordType: "group",
      description: payload.description,
      balance: 0,
      editable: true,
      summarize: payload.summarize,
      type: "Ledger",
      watch: [],
    } as Group;

    return newGroup;
  };
};

export const useAccountAPI = () => {
  const { addID, removeID, populateIds, depopulateIds } =
    useIdsStateAPI(GroupsIdAtom);

  const {
    getAtom,
    depopulateAtom: resetAtom,
    setAtom,
    populateAtom,
    updateAtom,
  } = useAtomFamilyStateAPI(GroupsAtomFamily);

  // const { addOpeningTransaction } = useBookTransactionAPI();
  const validateNewAccount = useValidateNewGroup();

  const addAccountState = (account: Group) => {
    addID(account.id);
    setAtom(account.id, account);
  };

  const createAccount = (payload: CreateGroupPayload): Group => {
    const account = validateNewAccount(payload);
    addAccountState(account);

    return account;
  };

  const deleteAccount = (id: string) => {
    const data = getAtom(id);
    if (data !== undefined) {
      resetAtom(id);
      removeID(id);
    }
  };

  return {
    createAccount,
    deleteAccount,
    getAccountState: getAtom,
    depopulateAccountState: resetAtom,
    setAccountState: setAtom,
    populateAccountState: populateAtom,
    updateAccountState: updateAtom,
    populateAccountIds: populateIds,
    depopulateAccountIds: depopulateIds,
  };
};
