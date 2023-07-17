"use client";

import {
  boolean,
  number,
  optionalNumber,
  optionalString,
  string,
} from "@/schema-utils";
import z from "zod";
import { Book } from "../book";
import { Group } from "../group/_schema";

export const BaseBookAndGroupSchema = z.object({
  id: number,
  companyId: string,
  companyFYId: string,
  userId: string,

  name: string,
  nickName: optionalString,

  balance: number,

  capital: boolean.optional(),
  group: optionalNumber,
  recordType: z.enum(["book", "group"]),
});

export const WatchBookOrGroupSchema = z.object({
  id: number,
  name: string,
  nickName: optionalString,
  balance: number,
  capital: boolean,
  group: optionalString,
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

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};
