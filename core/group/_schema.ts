"use client";

import { APIError } from "@/rng-resource";
import { boolean, cleanEmpty } from "@/schema-utils";
import { uniqueId } from "lodash";
import z from "zod";
import { BaseBookAndGroupSchema, WatchBookOrGroupSchema } from "../common";
import { useFYState } from "../state";

export const GroupSchema = BaseBookAndGroupSchema.extend({
  watch: z.array(WatchBookOrGroupSchema),
  recordType: z.literal("group"),
  editable: boolean,
});

export type Group = z.infer<typeof GroupSchema>;

export type GroupBalanceData = Pick<Group, "balance" | "watch">;

export type GroupMetaData = Omit<Group, "balance" | "watch">;

export const NewGroupSchema = GroupSchema.pick({
  name: true,
  nickName: true,
  capital: true,
  group: true,
  primary: true,
  type: true,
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
      id: uniqueId(),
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
      editable: true,
      primary: payload.primary,
      type: payload.type,
    }) as Group;

    return newGroup;
  };
};
