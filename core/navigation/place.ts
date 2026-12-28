/** The pages of a year, by the end of their address. */
const SECTIONS = {
  "": "statements",
  accounts: "accounts",
  "accounts/transfers": "transfers",
  ledgers: "ledgers",
  groups: "groups",
  transactions: "transactions",
  monthly: "monthly",
  check: "check",
  calculators: "calculators",
} as const;

export type Section = (typeof SECTIONS)[keyof typeof SECTIONS];
export type BookKind = "account" | "ledger";

/** Which page of the app an address means. */
export type Place =
  | { page: "companies" }
  | { page: "docs" }
  | { page: "year"; yearId: string; section: Section }
  | { page: "book"; yearId: string; kind: BookKind; bookId: string }
  | { page: "unknown" };

/** The browser writes letters like आ or a space in codes. */
function plain(part: string) {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function readPlace(pathname: string): Place {
  const [first, yearId, ...rest] = pathname.split("/").filter(Boolean).map(plain);
  if (!first) return { page: "companies" };
  if (first === "docs" && !yearId) return { page: "docs" };
  if (first !== "company" || !yearId) return { page: "unknown" };
  const [kind, bookId] = rest;
  if ((kind === "account" || kind === "ledger") && bookId && rest.length === 2) return { page: "book", yearId, kind, bookId };
  const at = rest.join("/");
  return at in SECTIONS ? { page: "year", yearId, section: SECTIONS[at as keyof typeof SECTIONS] } : { page: "unknown" };
}

export const isAppPath = (pathname: string) => readPlace(pathname).page !== "unknown";
