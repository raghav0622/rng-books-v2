import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { amountFromWords, readPayment } from "@/core/bills/readPayment";
import type { PictureLine } from "@/core/bills/readPicture";

/** What the picture reader made of screens and messages with made-up names. */
const seen = JSON.parse(readFileSync("tests/files/payment-lines.json", "utf8")) as Record<string, [string, number, number, number, number][]>;
const lines = (name: string): PictureLine[] => seen[name].map(([text, x, y, w, h]) => ({ text, x, y, w, h }));
const now = new Date(2026, 11, 27, 11, 0);
const read = (name: string) => {
  const payment = readPayment(lines(name), now);
  return payment && { ...payment, date: payment.date && payment.date.toLocaleDateString("en-CA") };
};
const message = (text: string) => readPayment(text.split("\n").map((line, i) => ({ text: line, x: 40, y: 100 + 40 * i, w: 600, h: 24 })), now);

describe("a payment screen", () => {
  it.each([
    ["white", { amount: 640, type: "DR", name: "Verma Kirana Store", upiId: "vermakirana@okaxis", date: "2026-12-05", reference: "633912345678", account: "1234" }],
    ["dark", { amount: 1250, type: "DR", name: "Dr. Mehta Clinic", upiId: "mehtaclinic@okhdfcbank", date: "2026-11-18", reference: "632287654321", account: "1234" }],
    ["dark-small", { amount: 1250, type: "DR", name: "Dr. Mehta Clinic", date: "2026-11-18", reference: "632287654321", account: "1234" }],
    ["got", { amount: 5000, type: "CR", name: "Ravi Kumar", upiId: "ravi.k@oksbi", date: "2026-10-01", reference: "627455512345", account: "1234" }],
    ["white2", { amount: 3747.5, type: "DR", name: "JVVNL Bill", date: "2026-09-14", reference: "625733311122", account: "1234" }],
    ["green", { amount: 640, type: "DR", name: "Verma Kirana", upiId: "vermakirana@ybl", date: "2026-12-05", reference: "633912345678", account: "1234" }],
    ["green-small", { amount: 640, type: "DR", name: "Verma Kirana", date: "2026-12-05", reference: "633912345678", account: "1234" }],
    ["green2", { amount: 15000, type: "DR", name: "Sunita Devi", date: "2026-12-07", reference: "634199988877", account: "6789" }],
    ["greengot", { amount: 55000, type: "CR", name: "Acme Builders Pvt Ltd", date: "2026-12-03", reference: "633755544433", account: "1234" }],
    ["words", { amount: 386, type: "DR", name: "Sharma Medical Hall", date: "2026-12-05", reference: "633912399999", account: "1234" }],
    // No year on the screen: the last 21 November.
    ["words2", { amount: 2100, type: "DR", name: "Apna Petrol Pump", date: "2026-11-21", reference: "632599912345", account: "1234" }],
    // Two accounts on it: the one the money left counts, not the other party's.
    ["bank", { amount: 55000, type: "DR", name: "Plotter and Prints", date: "2026-12-05", reference: "N339261234567890", account: "3456" }],
    ["bank2", { amount: 118000, type: "DR", name: "Rathi Hardware", date: "2026-12-05", reference: "633900011122", account: "1234" }],
  ])("%s", (name, expected) => expect(read(name)).toMatchObject(expected));

  it("leaves other pictures alone", () => {
    expect(read("other")).toBeNull();
    expect(readPayment([], now)).toBeNull();
  });

  it("trusts the amount in words over a wrong first digit", () => {
    const wrong = lines("words").map((line) => (line.text === "₹386" ? { ...line, text: "3386" } : line));
    expect(readPayment(wrong, now)?.amount).toBe(386);
  });

  it("gives no amount when nothing says that a number is money", () => {
    const unsure = lines("green").map((line) => (line.text === "₹640" ? { ...line, text: "3640" } : line));
    expect(readPayment(unsure, now)?.amount).toBeUndefined();
    expect(readPayment(unsure, now)?.name).toBe("Verma Kirana");
  });

  it("does not take a balance or a reward for the payment", () => {
    const more = [...lines("words"), { text: "Available balance ₹84,210.50", x: 60, y: 800, w: 500, h: 60 }, { text: "You won ₹1,000 cashback", x: 60, y: 900, w: 500, h: 70 }];
    expect(readPayment(more, now)?.amount).toBe(386);
  });
});

describe("a message from the bank", () => {
  it.each([
    ["sms", { amount: 640, type: "DR", name: "Verma Kirana", date: "2026-12-05", reference: "633912345678", account: "1234" }],
    ["sms2", { amount: 2349, type: "DR", name: "bigbasket", upiId: "bigbasket@ybl", date: "2026-12-04", reference: "633812312312", account: "6789" }],
    // "010ct26": the day comes from the UPI number then, 6274… is day 274 of 2026.
    ["smsgot", { amount: 5000, type: "CR", name: "Ravi Kumar", date: "2026-10-01", reference: "627455512345", account: "1234" }],
  ])("%s", (name, expected) => expect(read(name)).toMatchObject(expected));

  it("reads the other ways banks write it", () => {
    expect(message("Sent Rs.640.00\nFrom HDFC Bank A/C *1234\nTo VERMA KIRANA\nOn 05/12/26\nRef 633912345678\nNot You? Call 18002586161")).toMatchObject({
      amount: 640, type: "DR", name: "Verma Kirana", reference: "633912345678", account: "1234", date: new Date(2026, 11, 5),
    });
    expect(message("ICICI Bank Acct XX789 debited for Rs 1,500.00 on 04-Dec-26; GUPTA STORE credited. UPI:633812345678. Call 18002662 for dispute.")).toMatchObject({
      amount: 1500, type: "DR", name: "Gupta Store", reference: "633812345678", account: "789", date: new Date(2026, 11, 4),
    });
    expect(message("Your A/c XX1234 is credited with INR 25,000.00 on 06-12-2026. Avl Bal INR 1,84,310.45. Info: NEFT-ACME BUILDERS")).toMatchObject({
      amount: 25000, type: "CR", account: "1234", date: new Date(2026, 11, 6),
    });
  });

  it("takes the newest of several messages", () => {
    const two = message("Dear UPI user A/C X1234 debited by 90.0 on date 04Dec26 trf to CHAI WALA Refno 633812345671.\nDear UPI user A/C X1234 debited by 640.0 on date 05Dec26 trf to VERMA KIRANA Refno 633912345678.");
    expect(two).toMatchObject({ amount: 640, name: "Verma Kirana", reference: "633912345678" });
  });
});

it("reads amounts in words, the Indian way", () => {
  expect(amountFromWords("Rupees Three Hundred Eighty Six Only")).toBe(386);
  expect(amountFromWords("Rupees Two Thousand One Hundred Only")).toBe(2100);
  expect(amountFromWords("Rupees One Lakh Eighteen Thousand Five Only")).toBe(118005);
  expect(amountFromWords("Rupees One Crore Two Lakh Forty-Two Thousand Six Hundred and Seventy and Fifty Paise Only")).toBe(10242670.5);
  expect(amountFromWords("Rupees Thee Handed Eighty Sx Only")).toBeNull();
});
