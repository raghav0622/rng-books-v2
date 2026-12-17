import type { Group } from "../group/_schema";

/** "pos" keeps books with a balance >= 0, "neg" the rest (display only). */
export type BookSide = "pos" | "neg";

export const onSide = (balance: number, side?: BookSide) =>
  !side || (side === "pos" ? balance >= 0 : balance < 0);

/** Sum of the books on one side, through nested groups. */
export function sideTotal(group: Group, side?: BookSide): number {
  if (!side) return group.balance;
  return (group.watch ?? []).reduce((sum, entry) => {
    if (entry.recordType === "group") return sum + sideTotal(entry as Group, side);
    return onSide(entry.balance, side) ? sum + entry.balance : sum;
  }, 0);
}

export function hasBooksOnSide(group: Group, side?: BookSide): boolean {
  return (group.watch ?? []).some((entry) =>
    entry.recordType === "group" ? hasBooksOnSide(entry as Group, side) : onSide(entry.balance, side)
  );
}
