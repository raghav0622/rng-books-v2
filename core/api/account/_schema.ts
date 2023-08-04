import { optionalNumber, optionalString } from "@/schema-utils";

import z from "zod";
import { BookCommonData } from "../book";

// export const AccountGroups = () => {
//   const commonGroupData = {
//     editable: false,
//     group: "balance-sheet",

//     balance: 0,
//     watch: [],

//     type: "Account",
//     recordType: "group",
//   } as Omit<Group, "id" | "name" | "summarize">;

//   const createGroup = (name: string, summarize: boolean) => {
//     return {
//       ...commonGroupData,
//       id: `${name.replace(/ /g, "-")}`.toLowerCase(),
//       name,
//       summarize,
//     } as Group;
//   };

//   return [
//     createGroup("Saving Accounts", true),
//     createGroup("Overdraft Accounts", true),
//     createGroup("Fixed Deposits", true),

//     createGroup("Other Bank Accounts", true),

//     createGroup("Fixed Assets", true),

//     createGroup("Other Accounts", true),
//   ] as Group[];
// };

export const AccountGroupOptionSchema = z.enum([
  "Saving Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Other Bank Account",
  "Fixed Asset",
  "Other Account",
]);

export type AccountGroupOptions = z.infer<typeof AccountGroupOptionSchema>;

export const accountGroupOptions: AccountGroupOptions[] = [
  "Saving Account",
  "Overdraft Account",
  "Fixed Deposit",
  "Other Bank Account",
  "Fixed Asset",
  "Other Account",
];

export const AccountBookSchema = BookCommonData.extend({
  recordType: z.literal("account-book"),
  accountNumber: optionalString,
  ifscCode: optionalString,
  group: AccountGroupOptionSchema,
});

export type AccountBook = z.infer<typeof AccountBookSchema>;

export const NewAccountBookSchema = AccountBookSchema.pick({
  accountNumber: true,
  ifscCode: true,
  name: true,
  openDate: true,
  subCategory: true,
  group: true,
  description: true,
}).extend({
  openParticular: optionalString,
  openBalance: optionalNumber,
});

export type NewAccountBookPayload = z.infer<typeof NewAccountBookSchema>;

export const UpdateAccountBookSchema = AccountBookSchema.pick({
  name: true,
  description: true,

  accountNumber: true,
  ifscCode: true,
  locked: true,

  open: true,
  openDate: true,
  closeDate: true,
}).partial();

export type UpdateAccountBookPayload = z.infer<typeof UpdateAccountBookSchema>;
