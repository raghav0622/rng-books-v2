import dayjs from "dayjs";
import { currency } from "@/schema-utils";
import { RecurringEntry, dueDate, isDueIn, recurringVoucherId } from "../recurring/schedule";

/** One notification to show at a time. The service worker keeps and shows them. */
export type Reminder = { id: string; at: number; title: string; body: string; url: string; action?: string; /** Shown late up to here, if the device was off. */ until?: number };

/**
 * Repeating entries that are not in the books yet, one reminder a day: monthly
 * ones of this month and the next, the others for the whole year ahead and a
 * week before as well, so that the money for a premium is there.
 */
export function monthlyReminders({
  items,
  posted,
  nameOf,
  company,
  fyId,
  fyStart,
  fyEnd,
  now,
}: {
  items: RecurringEntry[];
  /** Ids of the entries in the year. */
  posted: string[];
  nameOf: (bookId: string) => string | undefined;
  company: { id: string; name: string };
  fyId: string;
  fyStart: Date;
  fyEnd: Date;
  now: Date;
}): { reminders: Reminder[]; due: number } {
  const have = new Set(posted);
  const days = new Map<string, RecurringEntry[]>();
  const early: Reminder[] = [];
  let due = 0;
  Array.from({ length: 12 }, (_, ahead) => {
    const month = dayjs(now).startOf("month").add(ahead, "month").format("YYYY-MM");
    items.forEach((item) => {
      const seldom = (item.every ?? 1) > 1;
      if (!isDueIn(item, month) || (ahead > 1 && !seldom)) return;
      const day = dayjs(dueDate(month, item.day));
      if (day.isBefore(fyStart, "day") || day.isAfter(fyEnd, "day")) return;
      if (have.has(recurringVoucherId(item.id, month))) return;
      if (!nameOf(item.primaryBook) || !nameOf(item.secondaryBook)) return;
      if (!day.isAfter(now, "day")) due += 1;
      const key = day.format("YYYY-MM-DD");
      days.set(key, [...(days.get(key) ?? []), item]);
      if (seldom)
        early.push({
          id: `soon-${company.id}-${item.id}-${key}`,
          at: day.subtract(7, "day").hour(9).valueOf(),
          until: day.hour(9).valueOf(),
          title: `${item.particular || nameOf(item.secondaryBook)} is due on ${day.format("D MMM")}`,
          body: `${currency(item.amount).trim()} · ${company.name}`,
          url: `/company/${fyId}?do=monthly`,
          action: "See",
        });
    });
  });
  const reminders = Array.from(days, ([day, list]) => {
    const names = list.map((item) => item.particular || nameOf(item.secondaryBook)!);
    const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");
    return {
      id: `monthly-${company.id}-${day}`,
      at: dayjs(`${day}T09:00`).valueOf(),
      until: dayjs(`${day}T09:00`).add(10, "day").valueOf(),
      title: list.length === 1 ? "Entry is due" : `${list.length} entries are due`,
      body: `${shown} · ${company.name}`,
      url: `/company/${fyId}?do=monthly`,
      action: "Add now",
    };
  });
  return { reminders: early.length ? [...early, ...reminders].sort((a, b) => a.at - b.at) : reminders, due };
}

/** "Any entries today?" at the chosen time for the next two weeks, not on a day already worked. */
export function dailyReminders(time: string, workedOn: string | null, now: Date): Reminder[] {
  return Array.from({ length: 14 }, (_, i) => dayjs(now).add(i, "day").format("YYYY-MM-DD"))
    .filter((day) => day !== workedOn)
    .map((day) => ({
      id: `daily-${day}`,
      at: dayjs(`${day}T${time}`).valueOf(),
      title: "Any entries today?",
      body: "Nothing was entered in your books today.",
      url: "/?do=entry",
      action: "New entry",
    }));
}
