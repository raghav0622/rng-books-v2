import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { dailyReminders, monthlyReminders } from "@/core/pwa/reminders";

const item = (id: string, day: number, particular: string | null = null) =>
  ({ id, day, particular, primaryBook: "bank", secondaryBook: "rent", type: "DR", amount: 100 }) as never;
const base = {
  company: { id: "co", name: "Goyal" },
  fyId: "fy1",
  fyStart: new Date(2026, 3, 1),
  fyEnd: new Date(2027, 2, 31),
  nameOf: (id: string) => ({ bank: "IOB", rent: "Rent" })[id],
  now: new Date(2026, 11, 23, 12),
};

describe("monthly reminders", () => {
  it("reminds at 9 on the day, once for all entries of a day, not for posted ones", () => {
    const { reminders, due } = monthlyReminders({ ...base, items: [item("a", 25), item("b", 25, "EMI"), item("c", 5)], posted: ["rec-c-2026-12"] });
    expect(due).toBe(0);
    expect(reminders.map((r) => [r.id, r.body])).toEqual([
      ["monthly-co-2026-12-25", "Rent, EMI · Goyal"],
      ["monthly-co-2027-01-25", "Rent, EMI · Goyal"],
      ["monthly-co-2027-01-05", "Rent · Goyal"],
    ]);
    expect(dayjs(reminders[0].at).format("DD-MM HH:mm")).toBe("25-12 09:00");
  });
  it("counts what is overdue, skips books that are gone and days outside the year", () => {
    expect(monthlyReminders({ ...base, items: [item("a", 5)], posted: [] }).due).toBe(1);
    expect(monthlyReminders({ ...base, items: [item("a", 5)], posted: [], nameOf: () => undefined }).reminders).toEqual([]);
    expect(monthlyReminders({ ...base, items: [item("a", 31)], posted: [], now: new Date(2027, 2, 10) }).reminders).toHaveLength(1);
  });
});

it("leaves out a day that was worked on", () => {
  const list = dailyReminders("20:00", "2026-12-23", base.now);
  expect(list).toHaveLength(13);
  expect(list[0].id).toBe("daily-2026-12-24");
});
