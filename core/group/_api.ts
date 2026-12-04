import "@/core/recoil-react-compat";
import { APIError } from "@/rng-resource";
import {
  atom,
  atomFamily,
  selector,
  selectorFamily,
  useRecoilCallback,
  useRecoilValue,
  waitForAll,
} from "recoil";
import { v4 } from "uuid";
import { AccountBook, AccountsWatchSelector, useAccountAPI, useAccountsList } from "../account";
import { FY } from "../fy";
import {
  LedgerBook,
  LedgersWatchSelector,
  useLedgerAPI,
  useLedgersList,
} from "../ledger";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import {
  CreateGroupPayload,
  Group,
  GroupWatch,
  GroupsWatch,
  builtinGroupIdForType,
  createWatch,
  isBuiltinGroupId,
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
      let watch: GroupsWatch[];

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
    ({ get }) => {
      const group = get(GroupsAtomFamily(id));

      const groupIds = get(GroupsIdAtom);
      const booksWatch = get(GroupBookBalanceSelectorFamily(id));

      const ancestors = new Set<string>();
      let parentId = group?.group;
      let guard = 0;
      while (parentId && guard < 32) {
        if (ancestors.has(parentId)) {
          break;
        }
        ancestors.add(parentId);
        parentId = get(GroupsAtomFamily(parentId))?.group;
        guard += 1;
      }

      const childGroups = groupIds
        .filter((childId) => childId !== id && !ancestors.has(childId))
        .map((childId) => get(GroupsAtomFamily(childId)))
        .filter((child) => child?.group === id)
        .map((child) => get(GroupSelectorFamily(child.id)));

      const balance =
        (booksWatch.balance || 0) +
        childGroups.reduce((sum, child) => sum + (child.balance || 0), 0);

      const payload = {
        ...group,
        balance,
        watch: [...booksWatch.watch, ...childGroups],
      } as Group;

      return payload;
    },
});

export const GroupsWatchSelector = selector<Pick<FY, "groupIds" | "groups">>({
  key: "fy-groups-data",
  get({ get }) {
    const ids = get(GroupsIdAtom);
    const groups = get(waitForAll(ids.map((id) => GroupSelectorFamily(id))));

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

    if (/^(balance sheet|capital a\/?c)$/i.test(payload.name.trim())) {
      throw new APIError("That name is reserved for a built-in group.");
    }

    const newGroup = {
      group: payload.group || builtinGroupIdForType(payload.type),
      id: v4(),
      name: payload.name,
      recordType: "group",
      description: payload.description,
      balance: 0,
      editable: true,
      summarize: payload.summarize,
      type: payload.type,
      watch: [],
    } as Group;

    return newGroup;
  };
};

export const useGroupAPI = () => {
  const { addID, removeID, populateIds, depopulateIds, idsValue } =
    useIdsStateAPI(GroupsIdAtom);
  const { ledgers } = useLedgersList();
  const { accounts } = useAccountsList();
  const { updateLedgerState } = useLedgerAPI();
  const { updateAccountState } = useAccountAPI();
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
    if (data === undefined || isBuiltinGroupId(id) || !data.editable) {
      return;
    }

    const parent = data.group ? getAtom(data.group) : undefined;
    const sibling = idsValue
      .map((groupId) => getAtom(groupId))
      .find(
        (group) =>
          group &&
          group.id !== id &&
          group.type === data.type &&
          group.group === (parent?.id ?? data.group)
      );
    const anySameType = idsValue
      .map((groupId) => getAtom(groupId))
      .find(
        (group) =>
          group &&
          group.id !== id &&
          group.type === data.type &&
          !isBuiltinGroupId(group.id)
      );
    const fallback =
      (parent && parent.id !== id ? parent.id : undefined) ||
      sibling?.id ||
      anySameType?.id ||
      builtinGroupIdForType(data.type);

    ledgers.forEach((ledger) => {
      if (ledger.group === id) {
        updateLedgerState(ledger.id, () => ({ group: fallback }));
      }
    });

    accounts.forEach((account) => {
      if (account.group === id) {
        updateAccountState(account.id, () => ({ group: fallback }));
      }
    });

    idsValue.forEach((groupId) => {
      const child = getAtom(groupId);
      if (child && child.id !== id && child.group === id) {
        updateAtom(child.id, () => ({ group: fallback }));
      }
    });

    resetAtom(id);
    removeID(id);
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
