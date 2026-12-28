import { expect, it } from "vitest";
import { EntryValues, fillFromPayment, takeBack } from "@/core/bills/fillFromPayment";
import type { Payment } from "@/core/bills/readPayment";

const empty: EntryValues = { bookId: "sbi", linkedId: null, dateText: "27-12-26", amountText: "", type: "CR", particular: "", reference: "" };
const payment: Payment = { amount: 640, type: "DR", name: "Verma Kirana", date: new Date(2026, 11, 5), reference: "633912345678", account: "1234" };
const given = { own: undefined, dateText: "05-12-26", ownBookPage: false };

it("fills the boxes nobody has touched", () => {
  expect(fillFromPayment(payment, empty, empty, given)).toEqual({
    amountText: "640", type: "DR", dateText: "05-12-26", particular: "Verma Kirana", reference: "633912345678",
  });
});

it("leaves what was typed or changed before the picture was read", () => {
  const typed = { ...empty, particular: "Ration", dateText: "06-12-26", type: "DR" as const };
  expect(fillFromPayment({ ...payment, type: "CR" }, typed, empty, given)).toEqual({ amountText: "640", reference: "633912345678" });
});

it("puts the entry in the account the picture names", () => {
  expect(fillFromPayment(payment, empty, empty, { ...given, own: "hdfc" }).bookId).toBe("hdfc");
  // Chosen by hand in the meantime: it stays.
  expect(fillFromPayment(payment, { ...empty, bookId: "cash" }, empty, { ...given, own: "hdfc" }).bookId).toBeUndefined();
  // Already on the other side: an entry cannot have one book twice.
  expect(fillFromPayment(payment, { ...empty, linkedId: "hdfc" }, empty, { ...given, own: "hdfc" }).bookId).toBeUndefined();
});

it("keeps the ledger whose page the entry was opened on, with the account on the other side", () => {
  const ledger = { ...empty, bookId: "verma" };
  const next = fillFromPayment(payment, ledger, ledger, { ...given, own: "sbi", ownBookPage: true });
  expect(next.bookId).toBeUndefined();
  expect(next.linkedId).toBe("sbi");
  expect(next.type).toBe("DR");
});

it("takes back only what is still as the picture filled it in", () => {
  const filled = fillFromPayment(payment, empty, empty, given);
  const now = { ...empty, ...filled, particular: "Verma Kirana, ration" };
  expect(takeBack(filled, empty, now)).toEqual({ amountText: "", type: "CR", dateText: "27-12-26", reference: "" });
});
