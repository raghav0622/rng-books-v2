"use client";

import { APIError } from "@/rng-resource";
import { cleanEmpty } from "@/schema-utils";
import {
  atom,
  atomFamily,
  selector,
  selectorFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { v4 as uuidv4 } from "uuid";
import { Book, bookAtomFamily, bookIdAtom, useBookAPI } from "../book";
import { WatchBookOrGroup, createWatch } from "../common";
import { useExecuteOperation, useFYState } from "../state";
import { CreateGroupPayload, Group } from "./_schema";

export const useValidateNewGroup = () => {
  const fy = useFYState();
  const { groups } = fy;

  return (payload: CreateGroupPayload): Group => {
    if (groups.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Group Name already in use!", "name");
    }
    const capital = Boolean(payload.group === "capital");
    const newGroup = cleanEmpty({
      id: uuidv4(),
      balance: 0,
      capital,
      companyFYId: fy.id,
      companyId: fy.companyId,
      name: payload.name,
      recordType: "group",
      userId: fy.userId,
      watch: [],
      group: capital ? undefined : payload.group,
      editable: true,
      summarize: payload.summarize,
      type: "Ledger",
    }) as Group;

    return newGroup;
  };
};

export const groupIdAtom = atom<string[]>({
  key: "groups",
  default: [],
});

export const useGroupIdState = () => {
  const set = useSetRecoilState(groupIdAtom);
  const groupIdValue = useRecoilValue(groupIdAtom);
  const resetGroupId = useResetRecoilState(groupIdAtom);

  const populateGroupId = (data: string[]) => set(data);

  const addGroupId = (id: string) => {
    set((t) => {
      return [...t, id];
    });
  };

  const removeGroupId = (id: string) => {
    set((payload) => {
      const groups = [...payload];
      const index = groups.indexOf(id, 0);

      groups.splice(index, 1);

      return groups;
    });
  };

  return {
    addGroupId,
    removeGroupId,
    groupIdValue,
    populateGroupId,
    resetGroupId,
  };
};

export const groupMetaDataAtomFamily = atomFamily<GroupMetaData, string>({
  key: "group-metadata",
  default: undefined,
});

export const useGroupMetaDataState = () => {
  const setGroupMetaData = useRecoilCallback(
    ({ set }) =>
      (id: string, payload: GroupMetaData) => {
        set(groupMetaDataAtomFamily(id), cleanEmpty(payload));
      }
  );

  const getGroupMetaData = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(groupMetaDataAtomFamily(id))
      .contents as GroupMetaData;
  });
  const resetGroupMetaData = useRecoilCallback(({ reset }) => (id: string) => {
    reset(groupMetaDataAtomFamily(id));
  });
  const populateGroupMetaData = (group: Group) =>
    setGroupMetaData(group.id, group);

  return {
    setGroupMetaData,
    getGroupMetaData,
    resetGroupMetaData,
    populateGroupMetaData,
  };
};

export const GroupBooksWatchSelectorFamily = selector<Group[]>({
  key: "group-books-balance-data",
  get: ({ get }) => {
    const groupIds = get(groupIdAtom);
    const bookIds = get(bookIdAtom);

    const groups: Group[] = groupIds.map((id) => {
      const meta = get(groupMetaDataAtomFamily(id));

      const books = bookIds
        .map((id) => get(bookAtomFamily(id)))
        .filter((el) => el.group === id) as Book[];

      const bookWatch = books.map(
        (book) => createWatch(book) as WatchBookOrGroup
      ) as WatchBookOrGroup[];

      const bookBalance = bookWatch.reduce((partialSum, elem) => {
        return partialSum + elem.balance;
      }, 0);

      const data = {
        ...meta,
        watch: bookWatch,
        balance: bookBalance,
      } as Group;

      return data;
    });
    return groups;
  },
});

export const GroupSelectorFamily = selectorFamily<Group, string>({
  key: "group-data",
  get:
    (id) =>
    ({ get }) => {
      const groups = get(GroupBooksWatchSelectorFamily);

      const group = groups.filter((g) => g.id === id)[0];

      const groupWatch = groups
        .filter((g) => g.group === id)
        .map(
          (group) => createWatch({ ...group }) as WatchBookOrGroup
        ) as WatchBookOrGroup[];

      const groupBalance = groupWatch.reduce((partialSum, elem) => {
        return partialSum + elem.balance;
      }, 0);

      const data = {
        ...group,
        watch: [...group.watch, ...groupWatch],
        balance: group.balance + groupBalance,
      } as Group;

      return data;
    },
});

export const useGroupAPI = () => {
  const { setGroupMetaData, resetGroupMetaData, getGroupMetaData } =
    useGroupMetaDataState();
  const { addGroupId, removeGroupId } = useGroupIdState();
  const { removeBookGroupFromLedger: removeBookGroup } = useBookAPI();
  const execute = useExecuteOperation();
  const validate = useValidateNewGroup();

  const getGroupData = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(GroupSelectorFamily(id)).contents as Group;
  });

  const create = (payload: CreateGroupPayload) => {
    const group = validate(payload);
    addGroupId(group.id);
    setGroupMetaData(group.id, group);

    execute();
  };

  const remove = async (payload: string) => {
    const data = getGroupData(payload);
    if (data.watch.length > 0) {
      data.watch.forEach((w) => {
        if (w.recordType === "book" && w.type === "Ledger") {
          removeBookGroup(w.id);
        } else {
          removeGroupGroup(w.id);
        }
      });
    }
    removeGroupId(payload);
    resetGroupMetaData(payload);
    execute();
  };

  const removeGroupGroup = (id: string) => {
    const currentGroup = getGroupMetaData(id);
    setGroupMetaData(id, { ...currentGroup, group: "capital" });
    execute();
  };

  const updateGroup = (id: string, payload: Partial<GroupMetaData>) => {
    const prev = getGroupMetaData(id);
    setGroupMetaData(id, {
      ...prev,
      ...payload,
    });
    execute();
  };
  return { create, remove, getGroupData, updateGroup, removeGroupGroup };
};

export const useGroupDataAPI = () => {
  const fy = useFYState();

  const newGroupGroup = [
    { id: "capital", name: "Capital A/c" },
    ...fy.groups.filter(
      (g) =>
        g.type === "Ledger" &&
        !!!g.name.startsWith("TDS - ") &&
        !!!g.name.startsWith("Interest -")
    ),
  ];

  const newLedgerGroup = [
    { id: "capital", name: "Capital A/c" },
    ...fy.groups.filter(
      (g) =>
        g.type === "Ledger" &&
        !!!g.name.startsWith("TDS - ") &&
        !!!g.name.startsWith("Interest -")
    ),
  ];

  return {
    newGroupGroup,
    newLedgerGroup,
  };
};
