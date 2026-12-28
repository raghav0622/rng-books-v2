import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { monthlyReminders } from "@/core/pwa/reminders";
import { postRecurring } from "@/core/recurring/post";
import { RecurringEntry, RecurringEntrySchema, isDueIn, nextDue, partsFor, recurringVoucherId, repeatText, seenFromBank } from "@/core/recurring/schedule";
import type { BookEntry } from "@/core/voucher/_schema";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const item = (more: Partial<RecurringEntry> = {}): RecurringEntry => ({ id: "r", primaryBook: "bank", secondaryBook: "lic", type: "DR", amount: 24500, day: 5, particular: null, ...more });
const YEAR = ["04", "05", "06", "07", "08", "09", "10", "11", "12"].map((month) => "2026-" + month).concat("2027-01", "2027-02", "2027-03");
const dueMonths = (more: Partial<RecurringEntry>) => YEAR.filter((month) => isDueIn(item(more), month)).map((month) => Number(month.slice(5)));

describe("how often an entry comes", () => {
  it("is every month unless it says otherwise", () => {
    expect(dueMonths({})).toHaveLength(12);
    expect(dueMonths({ every: 1, month: 8 })).toHaveLength(12);
  });

  it("is every 3 months, twice a year or once a year, from any month of it", () => {
    expect(dueMonths({ every: 3, month: 1 })).toEqual([4, 7, 10, 1]);
    // The same four months, whichever of them it was made in.
    expect(dueMonths({ every: 3, month: 10 })).toEqual([4, 7, 10, 1]);
    expect(dueMonths({ every: 6, month: 11 })).toEqual([5, 11]);
    expect(dueMonths({ every: 12, month: 3 })).toEqual([3]);
  });

  it("says it in words", () => {
    expect(repeatText(item())).toBe("Every month");
    expect(repeatText(item({ every: 3, month: 5 }))).toBe("Every 3 months: Feb, May, Aug, Nov");
    expect(repeatText(item({ every: 6, month: 10 }))).toBe("Every 6 months: Apr, Oct");
    expect(repeatText(item({ every: 12, month: 3 }))).toBe("Every year in Mar");
  });

  it("knows the next time", () => {
    const next = (more: Partial<RecurringEntry>, from: Date) => dayjs(nextDue(item(more), from)).format("DD-MM-YYYY");
    expect(next({ every: 12, month: 3 }, new Date(2026, 11, 27))).toBe("05-03-2027");
    expect(next({ every: 3, month: 3 }, new Date(2026, 11, 5))).toBe("05-12-2026");
    expect(next({ every: 3, month: 3 }, new Date(2026, 11, 6))).toBe("05-03-2027");
    expect(next({ day: 31 }, new Date(2027, 1, 3))).toBe("28-02-2027");
  });

  it("reads what was saved before there was a choice", () => {
    const old = { id: "r", primaryBook: "a", secondaryBook: "b", type: "DR", amount: 5, day: 1 };
    expect(RecurringEntrySchema.safeParse(old).success).toBe(true);
    expect(RecurringEntrySchema.safeParse({ ...old, every: 2 }).success).toBe(false);
  });
});

describe("a repeated payment in several books", () => {
  const emi = item({ amount: 12350, secondaryBook: "loan", parts: [{ book: "loan" }, { book: "interest", rate: 9.6 }] });

  it("works out the interest of a loan on what is still owed", () => {
    const owed = (sum: number) => (book: string) => (book === "loan" ? sum : 0);
    expect(partsFor(emi, owed(500000))).toEqual([{ book: "loan", amount: 8350 }, { book: "interest", amount: 4000 }]);
    // Whole rupees, as banks do it.
    expect(partsFor(emi, owed(491650))).toEqual([{ book: "loan", amount: 8417 }, { book: "interest", amount: 3933 }]);
    expect(partsFor({ ...emi, every: 3 }, owed(100000))).toEqual([{ book: "loan", amount: 9950 }, { book: "interest", amount: 2400 }]);
    // Nothing owed, no interest.
    expect(partsFor(emi, owed(0))).toEqual([{ book: "loan", amount: 12350 }]);
    expect(partsFor(emi, owed(-500))).toEqual([{ book: "loan", amount: 12350 }]);
  });

  it("keeps amounts that stay the same", () => {
    const fees = item({ amount: 9000, parts: [{ book: "fees", amount: 7500 }, { book: "bus" }, { book: "discount", amount: -300 }] });
    expect(partsFor(fees, () => 0)).toEqual([{ book: "fees", amount: 7500 }, { book: "bus", amount: 1800 }, { book: "discount", amount: -300 }]);
  });
});

describe("adding it to the books", () => {
  function year() {
    const draft = makeDraft();
    const account = (name: string) => draft.createAccount({ name, group: BALANCE_SHEET_GROUP_ID }).id;
    const [bank, loan] = [account("Bank"), account("Car loan")];
    const interest = draft.createLedger({ name: "Interest", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
    draft.createSpecialVoucher({ primaryBook: loan, primaryBookType: "account-book", transacionCategory: "open", type: "DR", amount: 500000, date: new Date(2024, 3, 1), particular: "Opening" } as never);
    const rows = (id: string) => (draft.accountView(id) ?? draft.ledgerView(id))!.transactions as BookEntry[];
    return { draft, bank, loan, interest, rows };
  }

  it("makes one entry with a fixed id, so a month cannot be added twice", () => {
    const { draft, bank, interest, rows } = year();
    const rent = item({ primaryBook: bank, secondaryBook: interest, amount: 700, particular: "Rent" });
    postRecurring(draft, rent, "2024-06");
    expect(rows(bank)).toHaveLength(1);
    expect(rows(bank)[0]).toMatchObject({ id: recurringVoucherId("r", "2024-06"), amount: 700, type: "DR", particular: "Rent" });
    expect(rows(bank)[0].split).toBeFalsy();
    expect(() => postRecurring(draft, rent, "2024-06")).toThrow(/already posted/);
  });

  it("splits an EMI, each month on what the month before left", () => {
    const { draft, bank, loan, interest, rows } = year();
    const emi = item({ primaryBook: bank, secondaryBook: loan, amount: 12350, parts: [{ book: loan }, { book: interest, rate: 9.6 }] });
    postRecurring(draft, emi, "2024-04");
    postRecurring(draft, emi, "2024-05");
    expect(rows(bank).map((row) => row.amount)).toEqual([8350, 4000, 8417, 3933]);
    expect(rows(loan).at(-1)!.nextBalance).toBe(-500000 + 8350 + 8417);
    expect(new Set(rows(bank).map((row) => row.split)).size).toBe(2);
    // The month is known by the first entry of the payment.
    expect(rows(bank).map((row) => row.id)).toContain(recurringVoucherId("r", "2024-05"));
    expect(() => postRecurring(draft, emi, "2024-05")).toThrow(/already posted/);
    expect(rows(bank)).toHaveLength(4);
  });

  it("works out the interest you get on a loan you gave", () => {
    const { draft, bank, interest, rows } = year();
    const friend = draft.createAccount({ name: "Ravi (given)", group: BALANCE_SHEET_GROUP_ID }).id;
    draft.createSpecialVoucher({ primaryBook: friend, primaryBookType: "account-book", transacionCategory: "open", type: "CR", amount: 60000, date: new Date(2024, 3, 1), particular: "Opening" } as never);
    postRecurring(draft, item({ primaryBook: bank, secondaryBook: friend, type: "CR", amount: 5600, parts: [{ book: friend }, { book: interest, rate: 12 }] }), "2024-04");
    expect(rows(bank).map((row) => [row.type, row.amount])).toEqual([["CR", 5000], ["CR", 600]]);
    expect(rows(friend).at(-1)!.nextBalance).toBe(55000);
  });
});

describe("an EMI that is repeated from the loan's own book", () => {
  const inLoan = { primaryBook: "loan", secondaryBook: "bank", type: "CR" as const, amount: 7650 };
  const isBank = (id: string) => id === "bank";

  it("is turned round, so that the bank pays and the lines are the loan and its interest", () => {
    expect(seenFromBank(inLoan, isBank)).toEqual({ primaryBook: "bank", secondaryBook: "loan", type: "DR", amount: 7650 });
  });

  it("is left alone when the bank pays already, or there is no bank in it, or both are one", () => {
    const fromBank = { ...inLoan, primaryBook: "bank", secondaryBook: "loan" };
    expect(seenFromBank(fromBank, isBank)).toBe(fromBank);
    expect(seenFromBank(inLoan, () => false)).toBe(inLoan);
    expect(seenFromBank(inLoan, () => true)).toBe(inLoan);
  });
});

describe("reminders for what comes seldom", () => {
  const base = {
    company: { id: "co", name: "Goyal" }, fyId: "fy1", fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31),
    nameOf: (id: string) => ({ bank: "IOB", lic: "LIC Premium" })[id], now: new Date(2026, 11, 23, 12), posted: [] as string[],
  };

  it("comes a week before as well, however far away it is", () => {
    const { reminders, due } = monthlyReminders({ ...base, items: [item({ every: 12, month: 3 })] });
    expect(due).toBe(0);
    expect(reminders.map((one) => [dayjs(one.at).format("DD-MM-YY HH:mm"), one.title, one.body])).toEqual([
      ["26-02-27 09:00", "LIC Premium is due on 5 Mar", "₹24,500.00 · Goyal"],
      ["05-03-27 09:00", "Entry is due", "LIC Premium · Goyal"],
    ]);
  });

  it("says nothing in the months between", () => {
    const { reminders } = monthlyReminders({ ...base, items: [item({ every: 6, month: 6 })] });
    // June is over and December 5 too: it is overdue, and the next one is after the year.
    expect(reminders.map((one) => dayjs(one.at).format("DD-MM"))).toEqual(["28-11", "05-12"]);
    expect(monthlyReminders({ ...base, items: [item({ every: 6, month: 6 })] }).due).toBe(1);
    expect(monthlyReminders({ ...base, items: [item({ every: 6, month: 6 })], posted: ["rec-r-2026-12"] }).reminders).toEqual([]);
  });
});
