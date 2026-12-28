import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, type Group } from "../group/_schema";
import { fireDate } from "@/schema-utils";

export type BookInfo = {
  id: string;
  name: string;
  balance: number;
  transactionCount?: number;
  lastTransactionDate?: unknown;
};

export type BooksSortKey = "name" | "entries" | "last" | "balance";
export type BooksSort = { key: BooksSortKey; dir: "asc" | "desc" };

export type BooksTableRow =
  | { type: "group"; id: string; name: string; depth: number; balance: number; books: number; open: boolean }
  | { type: "book"; id: string; name: string; depth: number; balance: number; entries: number; last: Date | null };

const BUILTIN = new Set<string>([BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID]);

function lastDate(value: unknown): Date | null {
  if (!value) return null;
  try {
    const date = fireDate(value as Date);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

/**
 * The rows of the Accounts / Ledgers table: groups first, then books, at
 * every level. The built-in Balance Sheet / Capital A/c group is not a row;
 * what sits in it shows at the top level. With a filter, only matching books
 * (and the groups above them) show, opened.
 */
export function booksTableRows(
  roots: Group[],
  books: Map<string, BookInfo>,
  options: { sort: BooksSort; filter?: string; closed?: Set<string> }
): BooksTableRow[] {
  const { sort } = options;
  const needle = (options.filter ?? "").trim().toLowerCase();
  const closed = options.closed ?? new Set<string>();
  const sign = sort.dir === "asc" ? 1 : -1;
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "en-IN", { sensitivity: "base", numeric: true });

  const bookRow = (id: string, stubName: string, stubBalance: number, depth: number): BooksTableRow & { type: "book" } => {
    const info = books.get(id);
    return {
      type: "book",
      id,
      name: info?.name ?? stubName,
      depth,
      balance: info?.balance ?? stubBalance ?? 0,
      entries: info?.transactionCount ?? 0,
      // A new book carries its creation day; only a real entry counts here.
      last: (info?.transactionCount ?? 0) > 0 ? lastDate(info?.lastTransactionDate) : null,
    };
  };
  const sortBooks = (rows: (BooksTableRow & { type: "book" })[]) =>
    rows.sort((a, b) => {
      let diff = 0;
      if (sort.key === "entries") diff = a.entries - b.entries;
      if (sort.key === "balance") diff = a.balance - b.balance;
      if (sort.key === "last") {
        if (!a.last || !b.last) return a.last ? -1 : b.last ? 1 : byName(a, b);
        diff = a.last.getTime() - b.last.getTime();
      }
      if (sort.key === "name") diff = byName(a, b);
      return diff ? diff * sign : byName(a, b);
    });
  const sortGroups = (groups: Group[]) =>
    [...groups].sort((a, b) => {
      if (sort.key === "balance") {
        const diff = (a.balance || 0) - (b.balance || 0);
        if (diff) return diff * sign;
      }
      return sort.key === "name" ? byName(a, b) * sign : byName(a, b);
    });

  // Returns the rows under one level, or [] when nothing matches the filter.
  const level = (items: Group["watch"], depth: number, q: string): BooksTableRow[] => {
    const groups = sortGroups(items.filter((w) => w.recordType === "group") as unknown as Group[]);
    const bookRows = sortBooks(
      items
        .filter((w) => w.recordType !== "group")
        .map((w) => bookRow(w.id, w.name, w.balance, depth))
        .filter((row) => !q || row.name.toLowerCase().includes(q))
    );
    const out: BooksTableRow[] = [];
    groups.forEach((group) => {
      // A group whose own name matches shows everything in it.
      const nameHit = !!q && group.name.toLowerCase().includes(q);
      const children = level(group.watch ?? [], depth + 1, nameHit ? "" : q);
      if (q && !children.length && !nameHit) return;
      const open = q ? true : !closed.has(group.id);
      out.push({
        type: "group",
        id: group.id,
        name: group.name,
        depth,
        balance: group.balance || 0,
        books: countIn(group),
        open,
      });
      if (open) out.push(...children);
    });
    out.push(...bookRows);
    return out;
  };

  const top: Group["watch"] = [];
  sortGroups(roots).forEach((root) => {
    if (BUILTIN.has(root.id)) top.push(...(root.watch ?? []));
    else top.push(root as unknown as Group["watch"][number]);
  });
  return level(top, 0, needle);
}

export type BooksNode = BooksTableRow & { inside: BooksNode[] };

/**
 * The same rows as blocks: one for each top group with all that is in it.
 * Books outside any group, and groups with no books, are kept apart.
 */
export function booksBlocks(rows: BooksTableRow[]) {
  const top: BooksNode[] = [];
  const empty: BooksNode[] = [];
  const above: BooksNode[] = [];
  rows.forEach((row) => {
    const node: BooksNode = { ...row, inside: [] };
    if (row.type === "group") {
      above[row.depth] = node;
      if (!row.books) return void empty.push(node);
    }
    (row.depth ? above[row.depth - 1].inside : top).push(node);
  });
  return { groups: top.filter((node) => node.type === "group"), loose: top.filter((node) => node.type === "book"), empty };
}

function countIn(group: Group): number {
  return (group.watch ?? []).reduce(
    (sum, w) => sum + (w.recordType === "group" ? countIn(w as unknown as Group) : 1),
    0
  );
}
