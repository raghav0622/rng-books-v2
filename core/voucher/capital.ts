"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { useYearContext } from "../year/context";
import { useVouchersList } from "./_api";
import { findCapitalVoucher } from "./capital-pure";

export {
  CAPITAL_BOOK_ID,
  CAPITAL_BOOK_TYPE,
  buildCapitalVoucher,
  findCapitalVoucher,
  isCapitalVoucher,
  signedFromSpecial,
  specialPartsFromSigned,
} from "./capital-pure";

export function useCapitalVoucherAPI() {
  const { transactions } = useVouchersList();
  const { mutate } = useYearContext();

  const upsertCapitalOpen = (signedAmount: number, date: Date) => {
    mutate((draft) => draft.upsertCapitalOpen(signedAmount, date), {
      vouchers: true,
    }).catch(reportSaveFailed);
  };

  return {
    upsertCapitalOpen,
    findOpen: () => findCapitalVoucher(transactions, "open"),
    findClose: () => findCapitalVoucher(transactions, "close"),
  };
}