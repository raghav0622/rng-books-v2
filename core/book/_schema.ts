"use client";
import { v4 as uuidv4 } from "uuid";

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

export const AccountSubCategoryOptions: Array<AccountSubCategory> = [
  "Cash",
  "Savings Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Fixed Asset",
  "PPF Account",
  "Other Accounts",
];

export const AccountSubCategorySchema = z.enum([
  "Savings Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Fixed Asset",
  "Cash",
  "PPF Account",
  "Other Accounts",
]);

export type AccountSubCategory = z.infer<typeof AccountSubCategorySchema>;

export const LedgerSubCategorySchema = z.enum(["Volatile Ledger", "Ledger"]);

export const LedgerSubCategoryOptions = ["Volatile Ledger", "Ledger"];

export type LedgerSubCategory = z.infer<typeof LedgerSubCategorySchema>;

export const BookSchema = BaseBookAndGroupSchema.extend({
  subCategory: LedgerSubCategorySchema.or(AccountSubCategorySchema),
  open: boolean,
  openDate: date,
  closeDate: date.optional(),

  locked: boolean,
  transactionCount: number,
  transactions: z.array(BookTransactionSchema),
  recordType: z.literal("book"),

  accountNumber: optionalString,
  ifscCode: optionalString,
  linkedAccount: optionalString,
  linkedIntLedger: optionalString,
  linkedTdsLedger: optionalString,
  linkedDepriciationLedger: optionalString,
});

export type Book = z.infer<typeof BookSchema>;

// New Book Schema
export const NewBookSchema = BookSchema.pick({
  name: true,
  nickName: true,

  type: true,
  openDate: true,

  group: true,
  capital: true,
  linkedAccount: true,
  linkedDepriciationLedger: true,
  linkedIntLedger: true,
  linkedTdsLedger: true,
  primary: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export const NewLedgerSchema = NewBookSchema.omit({
  linkedDepriciationLedger: true,
  linkedIntLedger: true,
  linkedTdsLedger: true,
}).extend({
  type: z.literal("Ledger"),
  subCategory: LedgerSubCategorySchema,
});

export const NewAccountSchema = NewBookSchema.omit({
  capital: true,
  linkedAccount: true,
  linkedDepriciationLedger: true,
  linkedIntLedger: true,
  linkedTdsLedger: true,
}).extend({
  type: z.literal("Account"),
  subCategory: AccountSubCategorySchema,

  accountNumber: optionalString,
  ifscCode: optionalString,
});

// New Book Type
export type NewLedger = z.infer<typeof NewLedgerSchema>;
export type NewAccount = z.infer<typeof NewAccountSchema>;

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
      nickName: payload.nickName,
      type: payload.type,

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
      linkedAccount: payload.linkedAccount,
      primary: payload.primary,
    }) as Book;

    return newBook;
  };
};

export const useValidateNewAccount = () => {
  const fy = useFYState();
  const { books } = fy;
  const user = useCurrentUserStrict();
  const isCashAccountExist = !!books.filter((b) => b.subCategory === "Cash")
    .length;

  return (payload: NewAccount) => {
    if (books.filter((val) => val.name === payload.name).length > 0) {
      throw new APIError("Account Name already in use!");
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

    if (
      payload.subCategory !== "Cash" &&
      payload.subCategory !== "Fixed Asset" &&
      (!!!payload.accountNumber || !!!payload.ifscCode)
    ) {
      throw new APIError("Please add Account Number & IFSC Code");
    }

    if (payload.subCategory === "Cash" && isCashAccountExist) {
      throw new APIError("Only one cash account can be created.");
    }

    const newGroup =
      payload.subCategory === "Savings Account"
        ? "saving-accounts"
        : payload.subCategory === "Overdraft Account"
        ? "od-accounts"
        : payload.subCategory === "Fixed Asset"
        ? "fa-accounts"
        : payload.subCategory === "Fixed Deposit"
        ? "fd-accounts"
        : payload.subCategory === "Other Accounts"
        ? "other-accounts"
        : undefined;

    const newBook = cleanEmpty({
      id: uuidv4(),
      subCategory: payload.subCategory,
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

      group: newGroup,
      recordType: "book",
      locked: false,

      capital: undefined,
      open: true,
      closeDate: undefined,

      accountNumber: payload.accountNumber,
      ifscCode: payload.ifscCode,

      linkedDepriciationLedger: undefined,
      linkedIntLedger: undefined,
      linkedTdsLedger: undefined,
      linkedAccount: undefined,
      primary: payload.primary,
    }) as Book;
    return newBook;
  };
};

export const UpdateBookSchema = BookSchema.pick({
  name: true,
  nickName: true,
  capital: true,
  group: true,
  accountNumber: true,
  ifscCode: true,
  primary: true,
});

export type UpdateBook = z.infer<typeof UpdateBookSchema>;
