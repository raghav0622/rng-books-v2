import { describe, expect, it } from "vitest";
import { bookKind, groupKind } from "@/core/insights/classify";
import { ageBalance, reminderText, whatsappLink, whatsappNumber } from "@/core/insights/parties";

const d = (m: number, day: number) => new Date(2026, m - 1, day);

describe("group kinds", () => {
  const groups = [
    { id: "default-sundry-debtors", name: "Customers" },
    { id: "g1", name: "Bank OD A/c" },
    { id: "g2", name: "Delhi parties", group: "g3" },
    { id: "g3", name: "Sundry Creditors" },
    { id: "g4", name: "HDFC Bank" },
    { id: "g5", name: "Misc" },
  ];
  it("reads the standard group, the name, then the parent", () => {
    expect(groupKind("default-sundry-debtors", groups)).toBe("debtors");
    expect(groupKind("g1", groups)).toBe("od");
    expect(groupKind("g2", groups)).toBe("creditors");
    expect(groupKind("g4", groups)).toBe("bank");
    expect(groupKind("g5", groups)).toBe("other");
    expect(groupKind("missing", groups)).toBe("other");
    expect(bookKind({ name: "Suspense A/c", group: "g5" }, groups)).toBe("suspense");
  });
});

describe("ageing of a party's balance", () => {
  it("settles the oldest bills first and ages the rest", () => {
    const lines = [
      { date: d(1, 10), type: "CR" as const, amount: 10000 }, // bill 1 (Dr side up)
      { date: d(2, 20), type: "CR" as const, amount: 20000 }, // bill 2
      { date: d(3, 1), type: "DR" as const, amount: 15000 }, // payment
      { date: d(3, 25), type: "CR" as const, amount: 5000 }, // bill 3
    ];
    const result = ageBalance(lines, d(4, 10));
    expect(result.balance).toBe(20000);
    // bill 1 paid, bill 2 has 15,000 left (49 days), bill 3 5,000 (16 days)
    expect(result.buckets).toEqual([5000, 15000, 0, 0]);
    expect(result.oldest).toEqual(d(2, 20));
    expect(result.oldestDays).toBe(49);
  });

  it("works for money owed to a creditor (Cr side)", () => {
    const lines = [
      { date: d(1, 1), type: "DR" as const, amount: 8000 },
      { date: d(1, 5), type: "CR" as const, amount: 3000 },
    ];
    const result = ageBalance(lines, d(5, 1));
    expect(result.balance).toBe(-5000);
    expect(result.buckets).toEqual([0, 0, 0, 5000]);
  });

  it("is empty when settled", () => {
    const result = ageBalance(
      [
        { date: d(1, 1), type: "CR" as const, amount: 100 },
        { date: d(1, 2), type: "DR" as const, amount: 100 },
      ],
      d(2, 1)
    );
    expect(result).toEqual({ balance: 0, buckets: [0, 0, 0, 0], oldest: null, oldestDays: 0 });
  });
});

describe("WhatsApp reminder", () => {
  it("reads Indian mobile numbers", () => {
    expect(whatsappNumber("98765 43210")).toBe("919876543210");
    expect(whatsappNumber("+91-98765-43210")).toBe("919876543210");
    expect(whatsappNumber("09876543210")).toBe("919876543210");
    expect(whatsappNumber("12345")).toBeNull();
    expect(whatsappNumber(undefined)).toBeNull();
  });

  it("writes the message and the link", () => {
    const text = reminderText({ party: "Sharma Traders", company: "RNG & Co", amount: "₹20,000.00", since: d(2, 20) });
    expect(text).toContain("₹20,000.00 is due from you (oldest from 20 Feb 2026)");
    expect(whatsappLink("9876543210", "hi there")).toBe("https://wa.me/919876543210?text=hi%20there");
    expect(whatsappLink(null, "hi")).toBe("https://wa.me/?text=hi");
  });
});
