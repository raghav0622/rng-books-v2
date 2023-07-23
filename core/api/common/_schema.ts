"use client";

import {
  boolean,
  cleanEmpty,
  number,
  optionalString,
  string,
} from "@/schema-utils";
import z from "zod";
import { Book } from "../book";
import { Group } from "../group";

export const BaseBookAndGroupSchema = z.object({
  id: string,
  type: z.enum(["Account", "Ledger"]),
  name: string,
  balance: number,
  capital: boolean.optional(),
  group: optionalString,
  recordType: z.enum(["book", "group"]),
  primary: boolean.optional(),
});

export const WatchBookOrGroupSchema = z.object({
  id: string,
  name: string,
  nickName: optionalString,
  balance: number,
  capital: boolean.optional(),
  group: optionalString,
  pirmary: boolean.optional(),
  recordType: z.enum(["book", "group"]),
  type: z.enum(["Account", "Ledger"]),
});

export type WatchBookOrGroup = z.infer<typeof WatchBookOrGroupSchema>;

export const createWatch = (watch: Book | Group) => {
  return cleanEmpty({
    id: watch.id,
    balance: watch.balance,
    name: watch.name,
    recordType: watch.recordType,
    capital: watch.capital,
    group: watch.group || "",
    pirmary: watch.recordType === "group" ? watch.primary : false,
    type: watch.type,
  }) as WatchBookOrGroup;
};

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};
