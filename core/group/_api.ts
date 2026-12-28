"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { useYearContext } from "../year/context";
import { useGroupsWatch } from "../year/hooks";
import { alphabetical } from "../utils/sortOrder";
import { CreateGroupPayload, Group } from "./_schema";

export const useGroupsList = () => useGroupsWatch();

export const useAccountGroupsList = () => {
  const { groups } = useGroupsList();
  return alphabetical(groups.filter((group) => group.type === "Account"));
};

export const useNewGroupGroupOptions = () => {
  const { groups } = useGroupsList();
  return alphabetical(groups.filter((group) => group.type === "Ledger") as Group[]);
};

export const useGroupAPI = () => {
  const { mutate, fy } = useYearContext();

  const getGroupState = (id: string): Group | undefined =>
    fy?.groups.find((group) => group.id === id);

  return {
    getGroupState,
    createGroup: async (payload: CreateGroupPayload) => {
      let created!: Group;
      await mutate((draft) => {
        created = draft.createGroup(payload);
      });
      return created;
    },
    deleteGroup: (id: string) => {
      mutate((draft) => draft.deleteGroup(id)).catch(reportSaveFailed);
    },
    updateGroupState: (id: string, updater: (prev: Group) => Partial<Group>) => {
      mutate((draft) => {
        if (draft.data.groups[id]) {
          draft.updateGroup(id, updater);
        }
      }).catch(reportSaveFailed);
    },
  };
};