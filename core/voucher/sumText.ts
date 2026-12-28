/** The signs of a sum as people write them; the text itself keeps those of a keyboard. */
const SIGNS: Record<string, string> = { "*": "×", "/": "÷", "-": "−" };
const lakhs = (digits: string) => digits.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");

/** "250000*1.5" as it is shown while it is typed: "2,50,000×1.5". */
export const showSum = (text: string) => text.replace(/\.\d*|\d+|[*/-]/g, (part) => SIGNS[part] ?? (part[0] === "." ? part : lakhs(part)));

/** And back, also from what was pasted. */
export const readSum = (shown: string) => shown.replace(/[₹,\s]/g, "").replace(/[x×]/gi, "*").replace(/÷/g, "/").replace(/−/g, "-");

/** Where the cursor stands among the commas when so many characters are before it without them. */
export function caretIn(shown: string, before: number) {
  let at = 0;
  for (let left = before; left > 0 && at < shown.length; at++) if (shown[at] !== ",") left--;
  return at;
}

/**
 * A key of the phone form pressed in this text, where the cursor is or on what
 * is marked: a digit, "00", ".", a sign or "back".
 */
export function pressKey(text: string, [from, to]: [number, number], key: string): { text: string; at: number } {
  const after = text.slice(to);
  const before = text.slice(0, from);
  const put = (keys: string, head = before) => ({ text: head + keys + after, at: head.length + keys.length });
  if (key === "back") return to > from ? put("") : put("", before.slice(0, -1));
  // One sign after another: the last one counts.
  if (/[-+*/]/.test(key)) return before ? put(key, before.replace(/[-+*/]$/, "")) : put("");
  const number = /[\d.]*$/.exec(before)![0];
  if (key === ".") return number.includes(".") || /^\d*\./.test(after) ? put("") : put(number ? "." : "0.");
  const digits = number && number !== "0" ? key : key === "00" ? "0" : key;
  return put(digits, number === "0" ? before.slice(0, -1) : before);
}
