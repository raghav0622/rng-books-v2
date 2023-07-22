"use client";

import { v4 as uuidv4 } from "uuid";

import { APIError } from "@/rng-resource";
import { cleanEmpty, optionalNumber, optionalString } from "@/schema-utils";
import z from "zod";
import { useCurrentUserStrict } from "../../auth";
import { useFYState } from "../../state";
import { Book } from "../_schema";
import { BaseBookSchema } from "../base";

export const LedgerSubCategorySchema = z.enum(["Volatile Ledger", "Ledger"]);

export const LedgerSubCategoryOptions = ["Volatile Ledger", "Ledger"];

export type LedgerSubCategory = z.infer<typeof LedgerSubCategorySchema>;

export const LedgerSchema = BaseBookSchema.extend({
  subCategory: LedgerSubCategorySchema,
  linkedAccount: optionalString,
  type: z.literal("Ledger"),
});

export type LedgerBook = z.infer<typeof LedgerSchema>;

export const NewLedgerSchema = LedgerSchema.omit({
  balance: true,
  closeDate: true,
  id: true,
  locked: true,
  type: true,
  open: true,
  recordType: true,
  transactionCount: true,
  transactions: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewLedger = z.infer<typeof NewLedgerSchema>;

export const useValidateNewLedger = () => {
  const fy = useFYState();
  const { books } = fy;
  const user = useCurrentUserStrict();

  return (payload: NewLedger) => {
    if (books.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Book Name already in use!");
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
      id: uuidv4(),
      subCategory: payload.subCategory,
      openDate: payload.openDate,
      name: payload.name,
      type: "Ledger",

      companyFYId: fy.id,
      companyId: fy.companyId,
      userId: user.id,

      balance: 0,
      transactionCount: 0,
      transactions: [],

      group: payload.group,
      recordType: "book",
      locked: false,

      capital: payload.capital || false,
      open: true,
      closeDate: undefined,

      accountNumber: undefined,
      customerId: undefined,
      linkedDepriciationLedger: undefined,
      linkedIntLedger: undefined,
      linkedTdsLedger: undefined,
      ifscCode: undefined,
      linkedAccount: undefined,
      primary: payload.primary,
    }) as Book;

    return newBook;
  };
};
