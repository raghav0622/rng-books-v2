"use client";

import { useCurrentUserStrict } from "@/core/auth";
import { useFYState } from "@/core/state";
import { TransactionSchema } from "@/core/transaction";
import { APIError } from "@/rng-resource";
import {
  boolean,
  cleanEmpty,
  date,
  number,
  optionalNumber,
  optionalString,
} from "@/schema-utils";
import z from "zod";
import { BaseBookAndGroupSchema } from "../common";

export const BookTransactionSchema = TransactionSchema.extend({
  order: number,
  prevBalance: number,
  nextBalance: number,
});

export type BookTransaction = z.infer<typeof BookTransactionSchema>;

export const BookTypeSchema = z.enum(["Account", "Ledger"]);

export type BookType = z.infer<typeof BookTypeSchema>;

export const BookTypeOptions: BookType[] = ["Account", "Ledger"];

export const BookSchema = BaseBookAndGroupSchema.extend({
  type: BookTypeSchema,
  open: boolean,
  openDate: date,
  closeDate: date.optional(),

  volatile: boolean,
  locked: boolean,
  transactionCount: number,
  transactions: z.array(BookTransactionSchema),
  recordType: z.literal("book"),
});

export type Book = z.infer<typeof BookSchema>;

// New Book Schema
export const NewBookSchema = BookSchema.pick({
  name: true,
  nickName: true,

  type: true,
  volatile: true,
  openDate: true,

  group: true,
  capital: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

// New Book Type
export type NewBook = z.infer<typeof NewBookSchema>;

export const useValidateNewBook = () => {
  const fy = useFYState();
  const { books } = fy;
  const user = useCurrentUserStrict();

  return (payload: NewBook) => {
    if (books.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Book Name already in use!", "name");
    }
    if (payload.group !== undefined && payload.capital === true) {
      throw new APIError("Both BookGroup & Capital can not be selected.");
    }

    if (
      !(payload.openParticular === "" || !payload.openParticular) &&
      !payload.openBalance
    ) {
      throw new APIError("Add opening balance", "openBalance");
    }

    if (
      payload.openBalance &&
      (payload.openParticular === "" || !payload.openParticular)
    ) {
      throw new APIError("Add opening particular", "openParticular");
    }

    const newBook = cleanEmpty({
      id: (Number(books[books.length - 1]?.id) || 0) + 1,

      openDate: payload.openDate,
      name: payload.name,
      nickName: payload.nickName,
      type: payload.type,

      companyFYId: fy.id,
      companyId: fy.companyId,
      userId: user.id,

      balance: 0,
      transactionCount: 0,
      transactions: [],

      group: payload.group === 0 ? undefined : payload.group,
      recordType: "book",
      locked: false,

      capital: payload.capital || false,
      open: true,
      volatile: payload.volatile,
      closeDate: undefined,
    }) as Book;

    return newBook;
  };
};

export const UpdateBookSchema = BookSchema.pick({
  name: true,
  nickName: true,
  capital: true,
  group: true,
});

export type UpdateBook = z.infer<typeof UpdateBookSchema>;
