import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, Group } from "./_schema";

/**
 * Standard groups used in Indian books of account (Tally-style heads),
 * fitted to this app's two statements:
 * - "Account" groups sit under the Balance Sheet (assets and liabilities).
 * - "Ledger" groups sit under Capital A/c (incomes, expenses, drawings).
 * The docs page explains each one.
 */
export type DefaultGroup = {
  slug: string;
  name: string;
  type: Group["type"];
  side: "Asset" | "Liability" | "Income" | "Expense" | "Capital";
  description: string;
  examples: string[];
};

export const DEFAULT_GROUPS: DefaultGroup[] = [
  // Balance Sheet — assets (Dr balances)
  { slug: "cash-in-hand", name: "Cash-in-Hand", type: "Account", side: "Asset", description: "Physical cash kept at home, office or shop.", examples: ["Cash", "Petty cash"] },
  { slug: "bank-accounts", name: "Bank Accounts", type: "Account", side: "Asset", description: "Savings and current accounts in banks.", examples: ["SBI Savings", "HDFC Current"] },
  { slug: "deposits-asset", name: "Deposits (Asset)", type: "Account", side: "Asset", description: "Fixed and recurring deposits, security deposits given.", examples: ["FD", "RD", "Rent deposit"] },
  { slug: "investments", name: "Investments", type: "Account", side: "Asset", description: "Shares, mutual funds, bonds, PPF, NSC and other savings schemes.", examples: ["PPF A/c", "Mutual fund", "Shares"] },
  { slug: "fixed-assets", name: "Fixed Assets", type: "Account", side: "Asset", description: "Long-term property: land, building, vehicles, furniture, equipment.", examples: ["Car", "Flat", "Laptop"] },
  { slug: "loans-advances-asset", name: "Loans & Advances (Asset)", type: "Account", side: "Asset", description: "Money you have lent to others, advances paid.", examples: ["Loan to friend", "Advance to supplier"] },
  { slug: "sundry-debtors", name: "Sundry Debtors", type: "Account", side: "Asset", description: "Parties who owe you money for sales or services.", examples: ["Customer A", "Tenant"] },
  // Balance Sheet — liabilities (Cr balances)
  { slug: "bank-od", name: "Bank OD A/c", type: "Account", side: "Liability", description: "Overdraft and cash-credit accounts.", examples: ["BOB OD", "CC limit"] },
  { slug: "secured-loans", name: "Secured Loans", type: "Account", side: "Liability", description: "Loans backed by security: home, car, gold, loan against FD.", examples: ["Home loan", "Car loan"] },
  { slug: "unsecured-loans", name: "Unsecured Loans", type: "Account", side: "Liability", description: "Loans taken without security, often from family or friends.", examples: ["Loan from relative"] },
  { slug: "sundry-creditors", name: "Sundry Creditors", type: "Account", side: "Liability", description: "Parties you owe money to for purchases or services.", examples: ["Supplier", "Contractor"] },
  { slug: "duties-taxes", name: "Duties & Taxes", type: "Account", side: "Liability", description: "GST, TDS and other taxes payable or receivable.", examples: ["TDS 2025-26", "GST payable"] },
  // Capital A/c — incomes (Cr) and expenses (Dr)
  { slug: "direct-incomes", name: "Direct Incomes", type: "Ledger", side: "Income", description: "Main income: salary, business receipts, professional fees.", examples: ["Salary", "Fees", "Sales"] },
  { slug: "indirect-incomes", name: "Indirect Incomes", type: "Ledger", side: "Income", description: "Other income: interest, dividend, rent, gifts received.", examples: ["FD interest", "Dividend", "Rent received"] },
  { slug: "direct-expenses", name: "Direct Expenses", type: "Ledger", side: "Expense", description: "Costs of earning the main income.", examples: ["Purchases", "Wages", "Freight"] },
  { slug: "indirect-expenses", name: "Indirect Expenses", type: "Ledger", side: "Expense", description: "Running costs: bank charges, rent, electricity, travel.", examples: ["Bank charges", "Electricity", "Travel"] },
  { slug: "drawings", name: "Drawings", type: "Ledger", side: "Capital", description: "Personal and household spending taken out of capital.", examples: ["Household", "Medical", "Personal exp"] },
];

export function defaultGroupId(slug: string) {
  return "default-" + slug;
}

/** Ready-to-store groups for a brand-new financial year. */
export function makeDefaultGroups(): Group[] {
  return DEFAULT_GROUPS.map((item) => ({
    id: defaultGroupId(item.slug),
    name: item.name,
    recordType: "group",
    description: item.description,
    editable: true,
    summarize: false,
    balance: 0,
    type: item.type,
    group: item.type === "Account" ? BALANCE_SHEET_GROUP_ID : CAPITAL_ACCOUNT_GROUP_ID,
    watch: [],
  }));
}

/** Default groups whose name is not used yet (case-insensitive). */
export function missingDefaultGroups(existing: Pick<Group, "name">[]) {
  const taken = new Set(existing.map((group) => group.name.trim().toLowerCase()));
  return DEFAULT_GROUPS.filter((item) => !taken.has(item.name.toLowerCase()));
}
