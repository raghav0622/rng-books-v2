"use client";

import { AccountBook } from "./account";
import { LedgerBook } from "./ledger";

export type Book = AccountBook | LedgerBook;

// export const UpdateBookSchema = BookSchema.pick({
//   name: true,
//   capital: true,
//   group: true,
//   accountNumber: true,
//   ifscCode: true,
//   primary: true,
//   // open: true,
//   // closeDate: true,
//   // openDate: true,
// });

// export type UpdateBook = z.infer<typeof UpdateBookSchema>;
