"use client";

import { v4 as uuidv4 } from "uuid";
import { useSyncedFYStateAPI } from "../state";
import { useVoucherAPI, useVouchersList } from "./_api";
import { SpecialVoucher, Voucher } from "./_schema";

export const CAPITAL_BOOK_ID = "capital";
export const CAPITAL_BOOK_TYPE = "capital" as const;

export function isCapitalVoucher(
  voucher: Pick<Voucher, "primaryBookType">
): boolean {
  return voucher.primaryBookType === CAPITAL_BOOK_TYPE;
}

export function signedFromSpecial(
  type: "CR" | "DR",
  amount: number
): number {
  return type === "CR" ? amount : -amount;
}

export function specialPartsFromSigned(signed: number): {
  type: "CR" | "DR";
  amount: number;
} {
  if (signed >= 0) {
    return { type: "CR", amount: signed };
  }
  return { type: "DR", amount: -signed };
}

export function findCapitalVoucher(
  transactions: Voucher[],
  category: "open" | "close"
): SpecialVoucher | undefined {
  return transactions.find(
    (voucher) =>
      isCapitalVoucher(voucher) && voucher.transacionCategory === category
  ) as SpecialVoucher | undefined;
}

export function buildCapitalVoucher(payload: {
  id?: string;
  category: "open" | "close";
  signedAmount: number;
  date: Date;
  particular: string;
}): SpecialVoucher {
  const parts = specialPartsFromSigned(payload.signedAmount);
  return {
    id: payload.id ?? uuidv4(),
    date: payload.date,
    amount: parts.amount,
    type: parts.type,
    particular: payload.particular,
    primaryBook: CAPITAL_BOOK_ID,
    primaryBookType: CAPITAL_BOOK_TYPE,
    secondaryBook: undefined,
    secondaryBookType: undefined,
    transacionCategory: payload.category,
  };
}

/** Opening / closing capital as FY-level special vouchers (no book entry). */
export function useCapitalVoucherAPI() {
  const { transactions } = useVouchersList();
  const { createSpecialVoucher, deleteVoucher, updateVoucherState } =
    useVoucherAPI();
  const { updateAtom: updateSyncedFY } = useSyncedFYStateAPI();

  const upsertCapitalOpen = (signedAmount: number, date: Date) => {
    const existing = findCapitalVoucher(transactions, "open");

    if (!Number.isFinite(signedAmount) || signedAmount === 0) {
      if (existing) {
        deleteVoucher(existing);
      }
      updateSyncedFY(() => ({ capitalBackForward: 0 }));
      return;
    }

    const particular = "Opening capital";

    if (existing) {
      updateVoucherState(existing.id, () =>
        buildCapitalVoucher({
          id: existing.id,
          category: "open",
          signedAmount,
          date,
          particular: existing.particular || particular,
        })
      );
    } else {
      const { id: _id, ...payload } = buildCapitalVoucher({
        category: "open",
        signedAmount,
        date,
        particular,
      });
      createSpecialVoucher(payload);
    }

    updateSyncedFY(() => ({ capitalBackForward: signedAmount }));
  };

  return {
    upsertCapitalOpen,
    findOpen: () => findCapitalVoucher(transactions, "open"),
    findClose: () => findCapitalVoucher(transactions, "close"),
  };
}
