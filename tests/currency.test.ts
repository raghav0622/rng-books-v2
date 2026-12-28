import { afterEach, expect, it, vi } from "vitest";
import { currency } from "@/schema-utils";

const { NumberFormat } = Intl;
afterEach(() => {
  Intl.NumberFormat = NumberFormat;
});

const before = (num: number) =>
  new NumberFormat("en-in", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 2, signDisplay: "never" }).format(num);

it("writes rupees the Indian way, with the side only when asked", () => {
  for (const amount of [0, -0, 1, -1, 0.005, 1234.5, -98765432.109, 1e12, NaN]) expect(currency(amount)).toBe(before(amount) + " ");
  expect(currency(1234567.5)).toBe("₹12,34,567.50 ");
  expect(currency(-250, true)).toBe("₹250.00 DR");
  expect(currency(250, true)).toBe("₹250.00 CR");
});

it("does not set up the format again for every amount", () => {
  const made = vi.fn();
  Intl.NumberFormat = function (...options: ConstructorParameters<typeof NumberFormat>) {
    made();
    return new NumberFormat(...options);
  } as never;
  for (let amount = 0; amount < 20; amount += 1) currency(amount);
  expect(made).not.toHaveBeenCalled();
});
