import { expect, it } from "vitest";
import { inHindi, inWords } from "@/core/utils/amountInWords";

it("writes an amount the Indian way, as on a cheque", () => {
  expect(inWords(1)).toBe("Rupees One Only");
  expect(inWords(60000)).toBe("Rupees Sixty Thousand Only");
  expect(inWords(298214.65)).toBe("Rupees Two Lakh Ninety Eight Thousand Two Hundred Fourteen and Paise Sixty Five Only");
  expect(inWords(100019)).toBe("Rupees One Lakh Nineteen Only");
  expect(inWords(1250000000)).toBe("Rupees One Hundred Twenty Five Crore Only");
  expect(inWords(0.5)).toBe("Paise Fifty Only");
  expect(inWords(0)).toBe("Rupees Zero Only");
  // What a sum on the computer gives: 0.1 + 0.2 and the like.
  expect(inWords(1.005)).toBe("Rupees One and Paise One Only");
  expect(inWords(19.999)).toBe("Rupees Twenty Only");
});

it("writes it in Hindi", () => {
  expect(inHindi(60000)).toBe("साठ हज़ार रुपये मात्र");
  expect(inHindi(298214.65)).toBe("दो लाख अट्ठानवे हज़ार दो सौ चौदह रुपये और पैंसठ पैसे मात्र");
  expect(inHindi(1)).toBe("एक रुपया मात्र");
  expect(inHindi(0.25)).toBe("पच्चीस पैसे मात्र");
});
