import { fireDate } from "@/schema-utils";
import type { Company } from "./_schema";

const KEY = "rng-books:last-year";

/** The financial year opened last on this device, for "Continue" on the companies page. */
export function readLastYear(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveLastYear(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
}

/** Newest first. */
export const yearsOf = ({ fy }: Pick<Company, "fy">) =>
  [...(fy ?? [])].sort((a, b) => fireDate(b.fyEnd).getTime() - fireDate(a.fyEnd).getTime());

/**
 * Where something from outside a year goes (the app's icon menu, a reminder, a
 * shared file): the year used last. An entry cannot go in a closed one, so then
 * the newest open year of that company, or the only open one there is.
 * Undefined when only the person can tell.
 */
export function yearToOpen(companies: Pick<Company, "fy">[], last: string | null, forEntry: boolean): string | undefined {
  const company = companies.find(({ fy }) => fy?.some((year) => year.id === last));
  const lastYear = company?.fy.find((year) => year.id === last);
  if (lastYear && !(forEntry && lastYear.locked)) return lastYear.id;
  const open = companies.flatMap(yearsOf).filter((year) => !year.locked);
  return (company && yearsOf(company).find((year) => !year.locked)?.id) ?? (open.length === 1 ? open[0].id : undefined);
}
