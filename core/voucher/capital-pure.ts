import { v4 as uuidv4 } from "uuid";
import { SpecialVoucher, Voucher } from "./_schema";

export const CAPITAL_BOOK_ID = "capital";
export const CAPITAL_BOOK_TYPE = "capital" as const;

export function isCapitalVoucher(
  voucher: Pick<Voucher, "primaryBookType">
): boolean {
  return voucher.primaryBookType === CAPITAL_BOOK_TYPE;
}

export function signedFromSpecial(type: "CR" | "DR", amount: number): number {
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