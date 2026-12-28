/**
 * What a group stands for (cash, bank, debtors, expenses…), read from the
 * standard group it was made from, else from its name, else from its parent.
 */
export type GroupKind =
  | "cash"
  | "bank"
  | "od"
  | "debtors"
  | "creditors"
  | "fixed"
  | "investments"
  | "deposits"
  | "loans-given"
  | "loans-taken"
  | "taxes"
  | "income"
  | "expense"
  | "drawings"
  | "suspense"
  | "other";

const BY_SLUG: Record<string, GroupKind> = {
  "cash-in-hand": "cash",
  "bank-accounts": "bank",
  "bank-od": "od",
  "sundry-debtors": "debtors",
  "sundry-creditors": "creditors",
  "fixed-assets": "fixed",
  investments: "investments",
  "deposits-asset": "deposits",
  "loans-advances-asset": "loans-given",
  "secured-loans": "loans-taken",
  "unsecured-loans": "loans-taken",
  "duties-taxes": "taxes",
  "direct-incomes": "income",
  "indirect-incomes": "income",
  "direct-expenses": "expense",
  "indirect-expenses": "expense",
  drawings: "drawings",
};

// Order matters: "Bank OD" is an overdraft before it is a bank.
const BY_NAME: [RegExp, GroupKind][] = [
  [/suspense|difference/i, "suspense"],
  [/\b(od|overdraft|cash credit|cc limit)\b/i, "od"],
  [/cash/i, "cash"],
  [/bank/i, "bank"],
  [/debtor|receivable|customer/i, "debtors"],
  [/creditor|payable|supplier|vendor/i, "creditors"],
  [/fixed asset/i, "fixed"],
  [/investment/i, "investments"],
  [/deposit/i, "deposits"],
  [/(loan|advance).*(asset|given)|advance/i, "loans-given"],
  [/loan|borrow/i, "loans-taken"],
  [/tax|gst|tds|dut/i, "taxes"],
  [/income|revenue|sales|receipt/i, "income"],
  [/expense|purchase|cost/i, "expense"],
  [/drawing/i, "drawings"],
];

type GroupLike = { id: string; name: string; group?: string };

export function kindOfGroupName(group: GroupLike): GroupKind {
  if (group.id.startsWith("default-")) {
    const slug = group.id.slice("default-".length);
    if (BY_SLUG[slug]) return BY_SLUG[slug];
  }
  return BY_NAME.find(([pattern]) => pattern.test(group.name))?.[1] ?? "other";
}

/** Kind of the group `groupId`, looking up through parent groups. */
export function groupKind(groupId: string | undefined, groups: GroupLike[]): GroupKind {
  const byId = new Map(groups.map((group) => [group.id, group]));
  const seen = new Set<string>();
  let current = groupId ? byId.get(groupId) : undefined;
  let found: GroupKind = "other";
  while (current && !seen.has(current.id) && (found === "other" || found === "expense")) {
    seen.add(current.id);
    const kind = kindOfGroupName(current);
    // "Home Expenses" under Drawings is drawings, not an expense.
    if (found === "other" || kind === "drawings") found = kind;
    current = current.group ? byId.get(current.group) : undefined;
  }
  return found;
}

/** Kind of a book: its group's kind, or "suspense" for a book called Suspense. */
export function bookKind(book: { name: string; group: string }, groups: GroupLike[]): GroupKind {
  if (/suspense/i.test(book.name)) return "suspense";
  return groupKind(book.group, groups);
}

/** Cash or a bank: a payment goes through it. */
export const isMoney = (kind: GroupKind) => kind === "cash" || kind === "bank" || kind === "od";
