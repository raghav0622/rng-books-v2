import { beforeEach, expect, it, vi } from "vitest";
import { ownAccount, rememberOwnAccount } from "@/core/bills/ownAccount";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
});
const accounts = [
  { id: "sbi", accountNumber: "3001 234-1234" },
  { id: "hdfc", accountNumber: "50100123456789" },
  { id: "iob", accountNumber: "12340100006789" },
  { id: "cash" },
];

it("finds the account a payment screen names by its last digits", () => {
  expect(ownAccount(accounts, "1234")).toBe("sbi");
  expect(ownAccount(accounts, "234")).toBe("sbi");
  expect(ownAccount(accounts, undefined)).toBeUndefined();
  expect(ownAccount(accounts, "5555")).toBeUndefined();
});

it("does not choose between two accounts that end the same, unless one was used before", () => {
  expect(ownAccount(accounts, "6789")).toBeUndefined();
  rememberOwnAccount("6789", "iob");
  expect(ownAccount(accounts, "6789")).toBe("iob");
  // The account number, when only one fits, counts more than an entry saved in the wrong book.
  rememberOwnAccount("1234", "cash");
  expect(ownAccount(accounts, "1234")).toBe("sbi");
});

it("leaves out a book that is locked or not in this company", () => {
  rememberOwnAccount("5555", "gone");
  expect(ownAccount(accounts, "5555")).toBeUndefined();
  expect(ownAccount([{ ...accounts[0], locked: true }], "1234")).toBeUndefined();
});
