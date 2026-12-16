/** What to load from Firestore before applying a year mutation. */
export type YearMutatePreload = {
  /** Load entry lines for these book ids only. */
  books?: string[];
  /** Load the voucher map for this year. */
  vouchers?: boolean;
  /** Load every book entry and all vouchers (merge, convert, group delete paths). */
  fullYear?: boolean;
};

export function bookIdsForVoucher(voucher: {
  primaryBook: string;
  secondaryBook?: string;
}): string[] {
  return [voucher.primaryBook, voucher.secondaryBook].filter(
    (id): id is string => typeof id === "string" && id.length > 0
  );
}

export function bookIdsForSimplePayload(payload: {
  primaryBook: string;
  secondaryBook: string;
}): string[] {
  return [payload.primaryBook, payload.secondaryBook];
}