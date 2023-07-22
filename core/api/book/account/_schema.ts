"use client";

import { v4 as uuidv4 } from "uuid";

import { APIError } from "@/rng-resource";
import { cleanEmpty, optionalNumber, optionalString } from "@/schema-utils";
import z from "zod";
import { useFYState } from "../../state";
import { BaseBookSchema } from "../base";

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

export const AccountSchema = BaseBookSchema.extend({
  subCategory: AccountSubCategorySchema,
  accountNumber: optionalString,
  ifscCode: optionalString,
  linkedIntLedger: optionalString,
  linkedTdsLedger: optionalString,
  linkedDepriciationLedger: optionalString,
});

export type AccountBook = z.infer<typeof AccountSchema>;

export const NewAccountSchema = AccountSchema.omit({
  balance: true,
  capital: true,
  closeDate: true,
  group: true,
  id: true,
  linkedDepriciationLedger: true,
  linkedIntLedger: true,
  linkedTdsLedger: true,
  locked: true,
  open: true,
  primary: true,
  recordType: true,
  type: true,
  transactionCount: true,
  transactions: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewAccount = z.infer<typeof NewAccountSchema>;

export const useValidateNewAccount = () => {
  const fy = useFYState();
  const { books } = fy;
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
      type: "Account",

      companyFYId: fy.id,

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

      primary: false,
    }) as AccountBook;
    return newBook;
  };
};
