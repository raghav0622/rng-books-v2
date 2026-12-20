import { createFYLinkData } from "../company-fy-link/_schema";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";

export const BACKUP_APP = "rng-books";
export const BACKUP_VERSION = 1;

export type Backup = {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: Date;
  company: Company;
  years: FY[];
};

/** Dates become { $date } so they come back as dates, and text that looks like a date stays text. */
function encode(value: unknown): unknown {
  if (value instanceof Date) {
    return { $date: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return value.map(encode);
  }
  if (value && typeof value === "object") {
    if (typeof (value as { toDate?: unknown }).toDate === "function") {
      return encode((value as { toDate: () => Date }).toDate());
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, encode(entry)])
    );
  }
  return value;
}

function decode(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(decode);
  }
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    if (typeof row.$date === "string") {
      const date = new Date(row.$date);
      if (Number.isNaN(date.getTime())) {
        throw new Error("This backup has a date that cannot be read.");
      }
      return date;
    }
    return Object.fromEntries(
      Object.entries(row).map(([key, entry]) => [key, decode(entry)])
    );
  }
  return value;
}

export function serializeBackup(company: Company, years: FY[], now = new Date()): string {
  const backup: Backup = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now,
    company,
    years,
  };
  return JSON.stringify(encode(backup));
}

export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This is not an RNG Books backup file.");
  }
  const row = raw as Partial<Backup> | null;
  if (!row || typeof row !== "object" || row.app !== BACKUP_APP) {
    throw new Error("This is not an RNG Books backup file.");
  }
  if (typeof row.version !== "number" || row.version > BACKUP_VERSION) {
    throw new Error("This backup was made by a newer version of the app.");
  }
  const backup = decode(raw) as Backup;
  if (
    typeof backup.company?.name !== "string" ||
    !backup.company.name ||
    !Array.isArray(backup.years)
  ) {
    throw new Error("This backup file is incomplete.");
  }
  backup.years.forEach((year) => {
    const lists = [year?.accounts, year?.ledgers, year?.groups, year?.transactions];
    if (
      typeof year?.name !== "string" ||
      !(year.fyStart instanceof Date) ||
      !(year.fyEnd instanceof Date) ||
      !lists.every(Array.isArray)
    ) {
      throw new Error("This backup file is incomplete.");
    }
  });
  return backup;
}

/** "Name", or "Name (restored)", "Name (restored 2)"… when it is taken. */
export function freeCompanyName(name: string, taken: string[]): string {
  const used = new Set(taken.map((item) => item.toLowerCase()));
  if (!used.has(name.toLowerCase())) {
    return name;
  }
  for (let n = 1; ; n += 1) {
    const next = `${name} (restored${n > 1 ? " " + n : ""})`;
    if (!used.has(next.toLowerCase())) {
      return next;
    }
  }
}

/**
 * A backup as a brand-new company: new company and year ids and the signed-in
 * owner, so restoring can never overwrite books that are already there.
 */
/** Bill files are not in a backup: keep no links to another company's files. */
function withoutBills<T extends { bills?: unknown }>(rows: T[]): T[] {
  return rows.map((row) => {
    if (!row || !("bills" in row)) return row;
    const copy = { ...row };
    delete copy.bills;
    return copy;
  });
}

export function prepareRestore(
  backup: Backup,
  options: { userId: string; takenNames: string[]; newId: () => string }
): { company: Company; years: FY[] } {
  const companyId = options.newId();
  const name = freeCompanyName(backup.company.name, options.takenNames);
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const years = backup.years.map((year) => ({
    ...year,
    transactions: withoutBills(year.transactions),
    accounts: year.accounts.map((book) => ({ ...book, transactions: withoutBills(book.transactions ?? []) })),
    ledgers: year.ledgers.map((book) => ({ ...book, transactions: withoutBills(book.transactions ?? []) })),
    id: `${slug || "year"}_${year.name.replace(/\W/g, "_")}_${options.newId().slice(0, 8)}`,
    companyId,
    userId: options.userId,
  }));
  return {
    years,
    company: {
      ...backup.company,
      id: companyId,
      name,
      userId: options.userId,
      fy: years.map((year) => createFYLinkData(year)),
    },
  };
}

export function backupCounts(backup: Backup) {
  return {
    years: backup.years.length,
    books: backup.years.reduce((n, y) => n + y.accounts.length + y.ledgers.length, 0),
    entries: backup.years.reduce((n, y) => n + y.transactions.length, 0),
  };
}
