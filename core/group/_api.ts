import {
  atom,
  atomFamily,
  selectorFamily,
  useRecoilCallback,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";
import { Book, bookAtomFamily, bookIdAtom } from "../book";
import { WatchBookOrGroup, createWatch } from "../common";
import { useExecuteOperation } from "../state";
import {
  Group,
  GroupBalanceData,
  GroupMetaData,
  NewGroup,
  useValidateNewGroup,
} from "./_schema";

export const groupIdAtom = atom<number[]>({
  key: "groups",
  default: [],
});

export const useGroupIdState = () => {
  const set = useSetRecoilState(groupIdAtom);
  const groupIdValue = useRecoilValue(groupIdAtom);
  const resetGroupId = useResetRecoilState(groupIdAtom);

  const populateGroupId = (data: number[]) => set(data);

  const addGroupId = (id: number) => {
    set((t) => {
      return [...t, id];
    });
  };

  const removeGroupId = (id: number) => {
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

export const groupMetaDataAtomFamily = atomFamily<GroupMetaData, number>({
  key: "group-metadata",
  default: undefined,
});

export const useGroupMetaDataState = () => {
  const setGroupMetaData = useRecoilCallback(
    ({ set }) =>
      (id: number, { balance, watch, ...rest }: Group) => {
        set(groupMetaDataAtomFamily(id), rest);
      }
  );

  const getGroupMetaData = useRecoilCallback(({ snapshot }) => (id: number) => {
    return snapshot.getLoadable(groupMetaDataAtomFamily(id))
      .contents as GroupMetaData;
  });
  const resetGroupMetaData = useRecoilCallback(({ reset }) => (id: number) => {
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

export const GroupBalanceSelectorFamily = selectorFamily<
  GroupBalanceData,
  number
>({
  key: "group-balance-data",
  get:
    (id) =>
    ({ get }) => {
      const bookIds = get(bookIdAtom);
      const books = bookIds
        .map((id) => get(bookAtomFamily(id)))
        .filter((el) => el.group === id) as Book[];

      const watch = books.map(
        (book) => createWatch(book) as WatchBookOrGroup
      ) as WatchBookOrGroup[];
      const balance = watch.reduce((partialSum, elem) => {
        return partialSum + elem.balance;
      }, 0);

      const data = {
        watch,
        balance,
      } as Pick<Group, "balance" | "watch">;

      return { ...data } as Group;
    },
});

export const useGroupAPI = () => {
  const {
    setGroupMetaData: setGroup,
    getGroupMetaData: getGroup,
    resetGroupMetaData: resetGroup,
  } = useGroupMetaDataState();
  const { addGroupId, removeGroupId } = useGroupIdState();
  const execute = useExecuteOperation();
  const validate = useValidateNewGroup();

  const create = async (payload: NewGroup) => {
    const group = validate(payload);
    addGroupId(group.id);
    setGroup(group.id, group);

    execute();
  };

  const remove = async (payload: number) => {
    // const data = getBook(payload);
    // if (data.transactionCount !== 0) {
    //   data.transactions.forEach((t) => {
    //     removeTransactionRecord(t.id);
    //   });
    // }
    // removeBookId(payload);
    // resetBook(payload);
    // execute();
  };

  return { create, remove };
};
