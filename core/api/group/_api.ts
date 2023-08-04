import { APIError } from "@/rng-resource";
import {
  atom,
  atomFamily,
  selector,
  selectorFamily,
  useRecoilCallback,
  useRecoilValue,
} from "recoil";
import { v4 } from "uuid";
import { AccountBook, AccountsWatchSelector } from "../account";
import { FY } from "../fy";
import { LedgerBook, LedgersWatchSelector, useLedgerAPI } from "../ledger";
import { SyncedStateAtom } from "../state";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import {
  CreateGroupPayload,
  Group,
  GroupWatch,
  Watch,
  createWatch,
} from "./_schema";

export const GroupsIdAtom = atom<string[]>({
  key: "groups-id",
  default: [],
});

export const GroupsAtomFamily = atomFamily<Group, string>({
  key: "group",
  default: undefined,
});

export const GroupBookBalanceSelectorFamily = selectorFamily<
  GroupWatch,
  string
>({
  key: "group-ki-books-ka-balance-data",
  get:
    (id) =>
    ({ get }) => {
      const group = get(GroupsAtomFamily(id));
      let watch: Watch[];

      if (group.type === "Account") {
        const accounts = get(AccountsWatchSelector).accounts.filter(
          (el) => el.group === id
        ) as AccountBook[];

        watch = accounts.map((book) => createWatch(book));
      } else {
        const ledgers = get(LedgersWatchSelector).ledgers.filter(
          (el) => el.group === id
        ) as LedgerBook[];

        watch = ledgers.map((book) => createWatch(book));
      }

      const balance = watch.reduce((partialSum, elem) => {
        return partialSum + elem.balance;
      }, 0);

      return {
        watch,
        balance,
      };
    },
});

export const GroupSelectorFamily = selectorFamily<Group, string>({
  key: "group-data-watching",
  get:
    (id) =>
    ({ get, getCallback }) => {
      const group = get(GroupsAtomFamily(id));

      const groupIds = get(GroupsIdAtom);

      const groupsWatch = groupIds
        .map((id) => ({
          ...get(GroupsAtomFamily(id)),
          ...get(GroupBookBalanceSelectorFamily(id)),
        }))
        .filter((g) => g.group === id)
        .map((i) => createWatch(i));

      const booksWatch = get(GroupBookBalanceSelectorFamily(id));

      const balance = groupsWatch.reduce((partialSum, elem) => {
        return partialSum + elem.balance;
      }, 0);

      const payload = {
        ...group,
        balance: booksWatch.balance + balance,
        watch: [...booksWatch.watch, ...groupsWatch],
      } as Group;

      //@ts-ignore
      getCallback(({ set }) => {
        set(GroupsAtomFamily(id), payload);
        set(SyncedStateAtom, false);
      });
      return payload;
    },
});

export const GroupsWatchSelector = selector<Pick<FY, "groupIds" | "groups">>({
  key: "fy-groups-data",
  get({ get }) {
    const ids = get(GroupsIdAtom);
    const groups = ids.map((id) => get(GroupSelectorFamily(id)));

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

export const useAccountGroupsList = () => {
  const data = useGroupsList();

  return data.groups.filter((i) => i.type === "Account");
};

export const useNewGroupGroupOptions = () => {
  const data = useGroupsList();

  return data.groups.filter((i) => i.type === "Ledger") as Group[];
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

export const useGroupAPI = () => {
  const { addID, removeID, populateIds, depopulateIds } =
    useIdsStateAPI(GroupsIdAtom);
  const { updateLedgerState } = useLedgerAPI();
  const {
    getAtom,
    depopulateAtom: resetAtom,
    setAtom,
    populateAtom,
    updateAtom,
  } = useAtomFamilyStateAPI(GroupsAtomFamily);

  // const { addOpeningTransaction } = useBookTransactionAPI();
  const validateNewGroup = useValidateNewGroup();

  const addGroupState = (account: Group) => {
    addID(account.id);
    setAtom(account.id, account);
  };

  const createGroup = (payload: CreateGroupPayload): Group => {
    const account = validateNewGroup(payload);
    addGroupState(account);

    return account;
  };

  const deleteGroup = (id: string) => {
    const data = getAtom(id);
    if (data !== undefined) {
      if (data.type === "Ledger" && data.id !== "Capital") {
        data.watch.forEach((watch) => {
          updateLedgerState(watch.id, () => ({
            group: "Capital",
          }));
        });
      }
      resetAtom(id);
      removeID(id);
    }
  };

  const getGroupState = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(GroupSelectorFamily(id)).contents as Group;
  });

  return {
    createGroup,
    deleteGroup,
    getGroupState,
    depopulateGroupState: resetAtom,
    setGroupState: setAtom,
    populateGroupState: populateAtom,
    updateGroupState: updateAtom,
    populateGroupIds: populateIds,
    depopulateGroupIds: depopulateIds,
  };
};
