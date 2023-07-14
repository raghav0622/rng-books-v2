"use client";

import { boolean, number, optionalString, string } from "@/schema-utils";
import z from "zod";
import { Book } from "./_book";
import { Group } from "./_group";

export const BaseBookAndGroupSchema = z.object({
  id: string,
  companyId: string,
  companyFYId: string,
  userId: string,

  name: string,
  nickName: optionalString.or(z.literal("")),

  balance: number,

  capital: boolean,
  group: optionalString.or(z.literal("")),
  recordType: z.enum(["book", "group"]),
});

export const WatchBookOrGroupSchema = z.object({
  id: string,
  name: string,
  nickName: optionalString.or(z.literal("")),
  balance: number,
  capital: boolean,
  group: optionalString.or(z.literal("")),
  recordType: z.enum(["book", "group"]),
});

export type WatchBookOrGroup = z.infer<typeof WatchBookOrGroupSchema>;

export const createWatch = (watch: Book | Group) => {
  return {
    id: watch.id,
    balance: watch.balance,
    name: watch.name,
    recordType: watch.recordType,
    nickName: watch.nickName || "",
    capital: watch.capital,
    group: watch.group || "",
  } as WatchBookOrGroup;
};
