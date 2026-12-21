import { describe, expect, it } from "vitest";
import { checkBooks, openingMismatches } from "@/core/insights/checks";
import { assembleYear } from "@/core/year/watch";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

const groups = [
  { id: "default-cash-in-hand", name: "Cash-in-Hand", group: BALANCE_SHEET_GROUP_ID },
  { id: "default-indirect-expenses", name: "Indirect Expenses", group: CAPITAL_ACCOUNT_GROUP_ID },
  { id: "default-direct-incomes", name: "Direct Incomes", group: CAPITAL_ACCOUNT_GROUP_ID },
];

function year() {
  const draft = makeDraft();
  groups.forEach((group) =>
    draft.createGroup({ name: group.name, type: group.group === BALANCE_SHEET_GROUP_ID ? "Account" : "Ledger", group: group.group } as never)
  );
  const groupId = (name: string) => Object.values(draft.data.groups).find((g) => g.name === name)!.id;
  const cash = draft.createAccount({ name: "Cash", group: groupId("Cash-in-Hand") });
  const rent = draft.createLedger({ name: "Rent", group: groupId("Indirect Expenses") });
  const fees = draft.createLedger({ name: "Fees", group: groupId("Direct Incomes") });
  const suspense = draft.createLedger({ name: "Suspense", group: CAPITAL_ACCOUNT_GROUP_ID });
  draft.createLedger({ name: "Unused", group: CAPITAL_ACCOUNT_GROUP_ID });
  const post = (day: number, type: "CR" | "DR", amount: number, other: { id: string }, particular?: string) =>
    draft.createSimpleVoucher({
      date: new Date(2024, 4, day),
      amount,
      type,
      particular,
      primaryBook: cash.id,
      primaryBookType: "account-book",
      secondaryBook: other.id,
      secondaryBookType: "ledger-book",
    });
  post(1, "DR", 15000, rent); // cash out before any money came in
  post(2, "CR", 250000, fees, "Fees"); // cash in, above 2 lakh
  post(3, "DR", 500, suspense, "?"); // suspense
  post(3, "DR", 500, suspense, "?"); // twice
  return assembleYear(draft.data);
}

describe("check books", () => {
  it("finds the usual mistakes", () => {
    const fy = year();
    const findings = checkBooks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(2024, 5, 1));
    const byId = Object.fromEntries(findings.map((f) => [f.id, f]));
    expect(Object.keys(byId).sort()).toEqual(
      ["cash-269st", "cash-40a3", "duplicates", "negative-cash", "no-narration", "suspense", "unused"].sort()
    );
    expect(byId["negative-cash"].items[0].detail).toContain("01-05-24");
    expect(byId["cash-40a3"].items[0].amount).toBe(15000);
    expect(byId["cash-269st"].items[0].amount).toBe(250000);
    expect(byId.suspense.items[0].label).toBe("Suspense");
    expect(byId.duplicates.items[0].detail).toBe("2 times");
    expect(byId.unused.items.map((i) => i.label)).toEqual(["Unused"]);
    expect(byId["no-narration"].items).toHaveLength(1);
  });

  it("compares openings with last year's closing", () => {
    const fy = year();
    const cash = fy.accounts[0];
    expect(openingMismatches(fy.accounts as never, new Map([[cash.id, 0]]))).toEqual([]);
    const off = openingMismatches(fy.accounts as never, new Map([[cash.id, 5000]]));
    expect(off[0].detail).toBe("Opening ₹0 Dr, last year closed at ₹5,000 Dr");
  });
});
