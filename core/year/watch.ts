import { AccountBook } from "../account/_schema";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  Group,
  createWatch,
  normalizeGroups,
} from "../group/_schema";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry, Voucher } from "../voucher/_schema";
import { YearData } from "./types";
import { alphabetical } from "../utils/sortOrder";

export function normalizeAccount(account: AccountBook): AccountBook {
  return {
    ...account,
    group:
      account.group === CAPITAL_ACCOUNT_GROUP_ID || !account.group
        ? BALANCE_SHEET_GROUP_ID
        : account.group,
  };
}

export function normalizeLedger(ledger: LedgerBook): LedgerBook {
  return {
    ...ledger,
    group:
      ledger.group === BALANCE_SHEET_GROUP_ID || !ledger.group
        ? CAPITAL_ACCOUNT_GROUP_ID
        : ledger.group,
  };
}

/** Same tree the old group selector built: book balances plus nested groups. */
export function decorateGroups(
  groups: Group[],
  accounts: AccountBook[],
  ledgers: LedgerBook[]
): Group[] {
  const normalized = normalizeGroups(groups);
  const byId = new Map(normalized.map((group) => [group.id, group]));
  const ids = normalized.map((group) => group.id);

  const watchGroup = (id: string, stack: Set<string>): Group => {
    const group = byId.get(id);
    if (!group || stack.has(id)) {
      return {
        ...(group || normalizeGroups([])[0]),
        id,
        balance: 0,
        watch: [],
      } as Group;
    }

    const nextStack = new Set(stack);
    nextStack.add(id);

    const books = (group.type === "Account" ? accounts : ledgers).filter(
      (book) => book.group === id
    );
    const bookWatch = books.map((book) => createWatch(book));

    const ancestors = new Set<string>();
    let parentId = group.group;
    let guard = 0;
    while (parentId && guard < 32) {
      if (ancestors.has(parentId)) {
        break;
      }
      ancestors.add(parentId);
      parentId = byId.get(parentId)?.group ?? "";
      guard += 1;
    }

    const childGroups = ids
      .filter((childId) => childId !== id && !ancestors.has(childId))
      .map((childId) => byId.get(childId))
      .filter((child): child is Group => !!child && child.group === id)
      .map((child) => watchGroup(child.id, nextStack));

    const balance =
      bookWatch.reduce((sum, entry) => sum + (entry.balance || 0), 0) +
      childGroups.reduce((sum, child) => sum + (child.balance || 0), 0);

    return {
      ...group,
      balance,
      // Display order: groups first, then books, each A–Z.
      watch: [...alphabetical(childGroups), ...alphabetical(bookWatch)],
    };
  };

  return ids.map((id) => watchGroup(id, new Set()));
}

export function capitalCarryForward(data: Pick<YearData, "header" | "ledgers">) {
  const ledgerSum = Object.values(data.ledgers).reduce(
    (sum, ledger) => sum + (ledger.balance || 0),
    0
  );
  return (data.header.capitalBackForward || 0) + ledgerSum;
}

const asVoucher = new WeakMap<BookEntry, Voucher>();

/** Entries as the books hold them: the same as their own documents, but for the edit history. */
function linesById(data: YearData): Map<string, Voucher> {
  const lines = new Map<string, Voucher>();
  if (data.vouchersLoaded) return lines;
  [...data.header.accountsIds, ...data.header.ledgersIds].forEach((bookId) =>
    (data.entries[bookId] ?? []).forEach((row) => {
      if (lines.has(row.id)) return;
      let voucher = asVoucher.get(row);
      if (!voucher) {
        const { prevBalance: _prev, nextBalance: _next, serial: _serial, ...rest } = row;
        voucher = rest as Voucher;
        asVoucher.set(row, voucher);
      }
      lines.set(row.id, voucher);
    })
  );
  return lines;
}

export function assembleYear(data: YearData): FY & { company: Company } {
  const accounts = ordered(
    data.header.accountsIds,
    data.accounts,
    (account) => ({
      ...normalizeAccount(account),
      transactions: data.entries[account.id] || [],
    })
  );
  const ledgers = ordered(
    data.header.ledgersIds,
    data.ledgers,
    (ledger) => ({
      ...normalizeLedger(ledger),
      transactions: data.entries[ledger.id] || [],
    })
  );
  const rawGroups = ordered(data.header.groupIds, data.groups, (group) => group);
  const groups = decorateGroups(rawGroups, accounts, ledgers);
  const lines = linesById(data);
  const transactions = data.header.transactionIds
    .map((id) => data.vouchers[id] ?? lines.get(id))
    .filter((voucher) => !!voucher);

  return {
    ...data.header,
    capitalCarryFoward: capitalCarryForward(data),
    accounts,
    accountsIds: accounts.map((account) => account.id),
    ledgers,
    ledgersIds: ledgers.map((ledger) => ledger.id),
    groups,
    groupIds: groups.map((group) => group.id),
    transactions,
    transactionIds: data.header.transactionIds,
    company: data.company,
  };
}

function ordered<T extends { id: string }>(
  ids: string[],
  map: Record<string, T>,
  present: (value: T) => T
) {
  const seen = new Set<string>();
  const rows: T[] = [];
  ids.forEach((id) => {
    const value = map[id];
    if (!value || seen.has(id)) {
      return;
    }
    seen.add(id);
    rows.push(present(value));
  });
  Object.values(map).forEach((value) => {
    if (seen.has(value.id)) {
      return;
    }
    seen.add(value.id);
    rows.push(present(value));
  });
  return rows;
}
