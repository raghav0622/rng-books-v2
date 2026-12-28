/**
 * The calculators by name, those used most first. Search knows only these; the
 * calculators themselves come when one is opened.
 */
export const CALCULATOR_NAMES = [
  { id: "tape", name: "Calculator", hint: "Adds up on a tape", words: "add sum total plus minus jod hisab" },
  { id: "gst", name: "GST", hint: "Add or take out", words: "cgst sgst igst tax inclusive exclusive" },
  { id: "interest", name: "Interest", hint: "Byaj between two dates", words: "vyaj ब्याज simple compound" },
  { id: "cash", name: "Cash count", hint: "Notes and Cash book", words: "coins denomination drawer tally galla" },
  { id: "tds", name: "TDS", hint: "How much to hold back", words: "194c 194j 194i 194h contractor professional rent" },
  { id: "emi", name: "Loan EMI", hint: "Interest year by year", words: "principal schedule kist" },
  { id: "percent", name: "Percent", hint: "Five answers at once", words: "percentage discount increase" },
  { id: "days", name: "Days and due date", hint: "Credit and due dates", words: "period msme 45 din" },
  { id: "price", name: "Cost and price", hint: "Profit on cost or price", words: "margin markup selling munafa" },
  { id: "words", name: "Amount in words", hint: "English and Hindi", words: "cheque shabdo" },
  { id: "deposit", name: "FD and RD", hint: "What the bank returns", words: "fixed recurring deposit maturity" },
  { id: "depreciation", name: "Depreciation", hint: "Half under 180 days", words: "wdv slm asset ghisawat" },
] as const satisfies readonly { id: string; name: string; hint: string; words: string }[];

export type CalculatorId = (typeof CALCULATOR_NAMES)[number]["id"];
