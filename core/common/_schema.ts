"use client";

import { boolean, number, optionalString, string } from "@/schema-utils";
import z from "zod";
import { Book } from "../book";
import { Group } from "../group";

export const BaseBookAndGroupSchema = z.object({
  id: string,
  type: z.enum(["Account", "Ledger"]),
  companyId: string,
  companyFYId: string,
  userId: string,

  name: string,
  nickName: optionalString,

  balance: number,

  capital: boolean.optional(),
  group: optionalString,
  recordType: z.enum(["book", "group"]),
  primary: boolean,
});

export const WatchBookOrGroupSchema = z.object({
  id: string,
  name: string,
  nickName: optionalString,
  balance: number,
  capital: boolean,
  group: optionalString,
  pirmary: boolean,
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
    pirmary: watch.primary,
  } as WatchBookOrGroup;
};

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};
