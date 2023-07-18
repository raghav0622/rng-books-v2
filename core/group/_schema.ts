"use client";

import { APIError } from "@/rng-resource";
import { cleanEmpty } from "@/schema-utils";
import z from "zod";
import { BaseBookAndGroupSchema, WatchBookOrGroupSchema } from "../common";
import { useFYState } from "../state";

export const GroupSchema = BaseBookAndGroupSchema.extend({
  watch: z.array(WatchBookOrGroupSchema),
  recordType: z.literal("group"),
});

export type Group = z.infer<typeof GroupSchema>;

export type GroupBalanceData = Pick<Group, "balance" | "watch">;

export type GroupMetaData = Omit<Group, "balance" | "watch">;

export const NewGroupSchema = GroupSchema.pick({
  name: true,
  nickName: true,
  capital: true,
  group: true,
});

export type NewGroup = z.infer<typeof NewGroupSchema>;

export const useValidateNewGroup = () => {
  const fy = useFYState();
  const { groups } = fy;

  return (payload: NewGroup): Group => {
    if (groups.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Group Name already in use!", "name");
    }
    if (payload.group !== undefined && payload.capital === true) {
      throw new APIError("Both BookGroup & Capital can not be selected.");
    }

    const newGroup = cleanEmpty({
      id: (Number(groups[groups.length - 1]?.id) || 0) + 1,
      balance: 0,
      capital: payload.capital,
      companyFYId: fy.id,
      companyId: fy.companyId,
      name: payload.name,
      recordType: "group",
      userId: fy.userId,
      watch: [],
      group: payload.group,
      nickName: payload.nickName,
    }) as Group;

    return newGroup;
  };
};
