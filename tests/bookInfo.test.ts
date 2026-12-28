import { describe, expect, it } from "vitest";
import { bookDetails, bookDetailsText } from "@/core/book/bookInfo";

const account = {
  id: "a1",
  name: "BOB Savings",
  recordType: "account-book",
  accountNumber: "1234567890",
  ifscCode: "barb0vjsurx",
  description: "Main account",
} as never;

describe("book details for copy buttons", () => {
  it("lists account details in order with bank read from IFSC", () => {
    const rows = bookDetails(account, "Bank Accounts");
    expect(rows.map((r) => r.label)).toEqual(["Name", "Group", "A/c no.", "IFSC", "Bank", "Branch code", "Note"]);
    expect(rows.find((r) => r.label === "IFSC")?.value).toBe("BARB0VJSURX");
    expect(rows.find((r) => r.label === "Bank")?.value).toBe("Bank of Baroda");
    expect(rows.find((r) => r.label === "Branch code")?.value).toBe("VJSURX");
  });

  it("ledgers and bare accounts only show what they have", () => {
    const ledger = { id: "l1", name: "Salary", recordType: "ledger-book", description: "" } as never;
    expect(bookDetails(ledger).map((r) => r.label)).toEqual(["Name"]);
    const bad = { ...(account as object), ifscCode: "XX12", description: undefined } as never;
    const rows = bookDetails(bad);
    expect(rows.map((r) => r.label)).toEqual(["Name", "A/c no.", "IFSC"]);
  });

  it("copy-all text is one 'Label: value' per line", () => {
    expect(bookDetailsText([{ label: "Name", value: "BOB" }, { label: "A/c no.", value: "12" }])).toBe("Name: BOB\nA/c no.: 12");
  });
});
