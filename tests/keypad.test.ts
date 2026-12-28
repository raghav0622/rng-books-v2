import { describe, expect, it } from "vitest";
import { evaluateAmount } from "@/core/voucher/keyboardEntry";
import { caretIn, pressKey, readSum, showSum } from "@/core/voucher/sumText";
import { effectOn } from "@/core/voucher/effect";
import type { NewSimpleVoucerPayload } from "@/core/voucher/_schema";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, makeDraft } from "./helpers/yearFixture";

describe("a sum while it is typed", () => {
  it("is shown with commas as they are read here", () => {
    expect(showSum("250000")).toBe("2,50,000");
    expect(showSum("999")).toBe("999");
    expect(showSum("12345678.5")).toBe("1,23,45,678.5");
    expect(showSum("0.12345")).toBe("0.12345");
    expect(showSum("")).toBe("");
  });

  it("groups every number of a sum and writes its signs as people do", () => {
    expect(showSum("120000*1.5-2000/4+50")).toBe("1,20,000×1.5−2,000÷4+50");
    expect(showSum("(5000+2500)/2")).toBe("(5,000+2,500)÷2");
    expect(showSum("1000+18%")).toBe("1,000+18%");
  });

  it("is read back as it was typed", () => {
    ["250000", "120000*1.5-2000/4+50", "1000+18%", "12."].forEach((text) => expect(readSum(showSum(text))).toBe(text));
    expect(readSum("₹ 2,50,000.00")).toBe("250000.00");
    expect(readSum("12 x 450")).toBe("12*450");
    expect(evaluateAmount(readSum("1,20,000×2−5"))).toBe(239995);
  });

  it("keeps the cursor behind the same digit when a comma comes or goes", () => {
    // "25000|" gets a comma: the cursor is still at the end.
    expect(caretIn("25,000", 5)).toBe(6);
    expect(caretIn("2,50,000", 1)).toBe(1);
    expect(caretIn("2,50,000", 2)).toBe(3);
    expect(caretIn("2,50,000", 0)).toBe(0);
  });
});

describe("the keys of the phone form", () => {
  /** Keys pressed one after the other, from an empty box. */
  const typed = (...keys: string[]) => keys.reduce((text, key) => pressKey(text, [text.length, text.length], key).text, "");

  it("write what is on them", () => {
    expect(typed("2", "5", "0", "00")).toBe("25000");
    expect(typed("1", "2", ".", "5", "0")).toBe("12.50");
  });

  it("do not begin a number with zeros", () => {
    expect(typed("00")).toBe("0");
    expect(typed("0", "0", "5")).toBe("5");
    expect(typed("0", "00")).toBe("0");
    expect(typed("5", "+", "0", "7")).toBe("5+7");
    expect(typed("0", ".", "0", "5")).toBe("0.05");
  });

  it("allow one point in a number, also as its first key", () => {
    expect(typed(".", "5")).toBe("0.5");
    expect(typed("1", ".", "5", ".", "2")).toBe("1.52");
    expect(typed("1", ".", "5", "+", ".", "5")).toBe("1.5+0.5");
  });

  it("change the sign instead of writing two", () => {
    expect(typed("+")).toBe("");
    expect(typed("5", "0", "+", "*", "3")).toBe("50*3");
    expect(evaluateAmount(typed("4", "5", "0", "*", "3", "-", "5", "0"))).toBe(1300);
  });

  it("work where the cursor is, and on what is marked", () => {
    expect(pressKey("2500", [1, 1], "9")).toEqual({ text: "29500", at: 2 });
    expect(pressKey("2500", [2, 2], "back")).toEqual({ text: "200", at: 1 });
    expect(pressKey("2500", [0, 4], "7")).toEqual({ text: "7", at: 1 });
    expect(pressKey("2500", [1, 3], "back")).toEqual({ text: "20", at: 1 });
    expect(pressKey("", [0, 0], "back")).toEqual({ text: "", at: 0 });
  });
});

describe("what an entry does to its two books", () => {
  it("is what saving it does", () => {
    const names = ["Cash", "Bank", "Fees", "Rent"] as const;
    const types = ["account-book", "account-book", "ledger-book", "ledger-book"] as const;
    for (const first of [0, 1, 2, 3]) {
      for (const second of [0, 1, 2, 3]) {
        if (first === second) continue;
        for (const type of ["CR", "DR"] as const) {
          const draft = makeDraft();
          const ids = names.map((name, i) => (i < 2 ? draft.createAccount({ name, group: BALANCE_SHEET_GROUP_ID }) : draft.createLedger({ name, group: CAPITAL_ACCOUNT_GROUP_ID })).id);
          const entry = { amount: 500, date: new Date(2024, 4, 5), type, primaryBook: ids[first], primaryBookType: types[first], secondaryBook: ids[second], secondaryBookType: types[second] } as NewSimpleVoucerPayload;
          draft.createSimpleVoucher(entry);
          ids.forEach((id) => {
            const balance = (draft.accountView(id) ?? draft.ledgerView(id))!.balance;
            expect(effectOn(id, entry), `${type} ${names[first]} with ${names[second]}: ${names[ids.indexOf(id)]}`).toBe(balance);
          });
        }
      }
    }
  });

  it("is known for the first book before the other one is picked", () => {
    expect(effectOn("cash", { type: "DR", amount: 500, primaryBook: "cash", primaryBookType: "account-book" })).toBe(-500);
    expect(effectOn("rent", { type: "DR", amount: 500, primaryBook: "cash", primaryBookType: "account-book" })).toBe(0);
  });
});
