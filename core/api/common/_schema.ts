"use client";

import { number, string } from "@/schema-utils";
import z from "zod";
import { Book } from "../book";
import { Group } from "../group";

export const BaseBookAndGroupSchema = z.object({
  id: string,
  type: z.enum(["Account", "Ledger"]),

  name: string,
  recordType: z.enum(["book", "group"]),

  balance: number,
});

export type WatchBookOrGroup = Book | Group;

export const createWatch = (watch: Book | Group) => watch;

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};
