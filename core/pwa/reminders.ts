import dayjs from "dayjs";
import { RecurringEntry, dueDate, recurringVoucherId } from "../recurring/schedule";

/** One notification to show at a time. The service worker keeps and shows them. */
export type Reminder = { id: string; at: number; title: string; body: string; url: string; action?: string; /** Shown late up to here, if the device was off. */ until?: number };

/** Monthly entries of this month and the next that are not in the books yet, one reminder a day. */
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
  let due = 0;
  [0, 1].forEach((ahead) => {
    const month = dayjs(now).startOf("month").add(ahead, "month").format("YYYY-MM");
    items.forEach((item) => {
      const day = dayjs(dueDate(month, item.day));
      if (day.isBefore(fyStart, "day") || day.isAfter(fyEnd, "day")) return;
      if (have.has(recurringVoucherId(item.id, month))) return;
      if (!nameOf(item.primaryBook) || !nameOf(item.secondaryBook)) return;
      if (!day.isAfter(now, "day")) due += 1;
      const key = day.format("YYYY-MM-DD");
      days.set(key, [...(days.get(key) ?? []), item]);
    });
  });
  const reminders = Array.from(days, ([day, list]) => {
    const names = list.map((item) => item.particular || nameOf(item.secondaryBook)!);
    const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");
    return {
      id: `monthly-${company.id}-${day}`,
      at: dayjs(`${day}T09:00`).valueOf(),
      until: dayjs(`${day}T09:00`).add(10, "day").valueOf(),
      title: list.length === 1 ? "Monthly entry is due" : `${list.length} monthly entries are due`,
      body: `${shown} · ${company.name}`,
      url: `/company/${fyId}?do=monthly`,
      action: "Add now",
    };
  });
  return { reminders, due };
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
