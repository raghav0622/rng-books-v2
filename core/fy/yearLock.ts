import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";

type Link = { id: string; name: string; fyEnd: Date; locked?: boolean };

/** The company's years with one locked or unlocked. A year with a later one after it never opens again. */
export function withYearLock<T extends Link>(years: T[], id: string, locked: boolean): T[] {
  const year = years.find((item) => item.id === id);
  if (!year) throw new APIError("This year is not in the company.");
  const end = fireDate(year.fyEnd).getTime();
  if (!locked && years.some((item) => fireDate(item.fyEnd).getTime() > end)) {
    throw new APIError(`FY ${year.name} stays locked: the next year has started from its balances.`);
  }
  return years.map((item) => (item.id === id ? { ...item, locked } : item));
}

/** The next year starts from closing balances, so they must not change any more. */
export function assertLockedForNext(year: { name: string; locked?: boolean }) {
  if (!year.locked) throw new APIError(`Lock FY ${year.name} first. The new year starts from its closing balances.`);
}
