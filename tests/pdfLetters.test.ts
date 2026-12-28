import PDFDocument from "@react-pdf/pdfkit";
import { readFileSync } from "fs";
import { describe, expect, it, vi } from "vitest";
import { type Run, KNOWN, cleanWords, lineCount, scripts, shorten, textWidth, wrapRuns } from "@/core/report-pdf/letters";

const font = (name: string) => new PDFDocument({ autoFirstPage: false }).registerFont("it", readFileSync(`public/font-pdf/${name}`)).font("it")._font;
const words = (runs: Run[], size: number, width: number) => wrapRuns(runs, size, width).map((line) => line.pieces.map((piece) => piece.text).join(""));

describe("the letters of the PDF", () => {
  it("knows how wide each letter of its two files is", () => {
    ([["anek-text-1.ttf", false], ["anek-bold-1.ttf", true]] as const).forEach(([file, bold]) => {
      const real = font(file);
      // The last number of all is no letter: it only ends the font's list.
      const codes = real.font.characterSet.filter((code) => code !== 0xffff);
      expect(codes.length).toBeGreaterThan(100);
      codes.forEach((code) => {
        const wide = real.widthOfString(String.fromCodePoint(code), 1000);
        expect(Math.abs(textWidth(String.fromCodePoint(code), 1000, bold) - wide)).toBeLessThanOrEqual(0.51);
        expect(KNOWN.test(String.fromCodePoint(code))).toBe(true);
      });
    });
  });

  it("has figures of one width, so sums stand under each other", () => {
    [false, true].forEach((bold) => expect(new Set(Array.from("0123456789", (figure) => textWidth(figure, 10, bold))).size).toBe(1));
  });
});

describe("breaking lines", () => {
  it("puts words of two weights one after another on a line", () => {
    const [line, ...more] = wrapRuns([{ text: "To " }, { text: "Cash", bold: true }, { text: " · milk" }], 8, 200);
    expect(more).toEqual([]);
    expect(line.pieces.map((piece) => [piece.text, !!piece.bold])).toEqual([["To ", false], ["Cash", true], [" · milk", false]]);
    expect(line.pieces[1].x).toBeCloseTo(textWidth("To ", 8), 5);
    expect(line.width).toBeCloseTo(textWidth("To ", 8) + textWidth("Cash", 8, true) + textWidth(" · milk", 8), 5);
  });

  it("goes on in the next line where the column ends, without the space between", () => {
    expect(words([{ text: "By Professional Fees in HDFC Current A/c" }], 7.2, textWidth("By Professional Fees in HDFC Current", 7.2) + 0.01)).toEqual(["By Professional Fees in HDFC Current", "A/c"]);
    expect(words([{ text: "one line" }], 8, 300)).toEqual(["one line"]);
    expect(words([{ text: "" }], 8, 300)).toEqual([""]);
  });

  it("never breaks between a word and the sign that belongs to it", () => {
    const runs = [{ text: "Fees (" }, { text: "Sharma", bold: true }, { text: "), paid" }];
    expect(words(runs, 8, textWidth("Fees (Sharma", 8, true))).toEqual(["Fees", "(Sharma),", "paid"]);
  });

  it("breaks a payment reference that is longer than the column, after a sign where there is one", () => {
    const long = "UPI/112233445566778899/PAYMENTFROMPHONE@okicici";
    const lines = words([{ text: long }], 7.6, 90);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0]).toBe("UPI/112233445566778899/");
    lines.forEach((line) => expect(textWidth(line, 7.6)).toBeLessThanOrEqual(90));
    expect(lines.map((line) => line.replace(/-$/, "")).join("")).toBe(long);
  });

  it("loses no letter, and no line is wider than its column", () => {
    const text = "To Cash Actual · UPI/112233445566778899/PAYMENTFROMPHONE@okicici paid for the car, and the rest in cash";
    for (let width = 40; width < 260; width += 7) {
      const lines = wrapRuns([{ text: text.slice(0, 3) }, { text: text.slice(3, 14), bold: true }, { text: text.slice(14) }], 7.6, width);
      lines.forEach((line) => expect(line.width).toBeLessThanOrEqual(width));
      const all = lines.map((line) => line.pieces.map((piece) => piece.text).join("").replace(/-$/, "")).join("").replace(/ /g, "");
      expect(all).toBe(text.replace(/ /g, ""));
    }
  });

  it("comes to an end where there is no room for even one letter", () => {
    [3, 0, -20].forEach((width) => {
      const lines = words([{ text: "To " }, { text: "Shop rent", bold: true }], 8, width);
      expect(lines.join("").replace(/[- ]/g, ""), `${width} wide`).toBe("ToShoprent");
    });
  });

  it("counts lines and shortens what has to stay on one", () => {
    expect(lineCount("cng", 7.6, 100)).toBe(1);
    expect(lineCount("By Cash Actual · a long narration that runs on and on", 7.6, 110)).toBe(2);
    expect(shorten("Grocery", 8, 100)).toBe("Grocery");
    const short = shorten("A narration much too long for the column it stands in", 8, 80);
    expect(short.endsWith("…")).toBe(true);
    expect(textWidth(short, 8)).toBeLessThanOrEqual(80);
  });
});

describe("words from anywhere", () => {
  it("takes line breaks, wide spaces and accents out", () => {
    expect(cleanWords("Paid\nto \t Café\u00a0Rio \u2011 bill")).toBe("Paid to Cafe Rio - bill");
  });

  it("keeps Hindi words apart from the letters the PDF has", () => {
    const [hindi, plain] = [(text: string) => ({ text, other: true }), (text: string) => ({ text, other: false })];
    expect(scripts("Milk दूध का बिल 250")).toEqual([plain("Milk "), hindi("दूध"), plain(" "), hindi("का"), plain(" "), hindi("बिल"), plain(" 250")]);
    expect(scripts("चाय-नाश्ता")).toEqual([hindi("चाय"), plain("-"), hindi("नाश्ता")]);
    expect(scripts("Milk")).toEqual([{ text: "Milk", other: false }]);
  });

  it("asks the device how wide its own letters are, once for each word", async () => {
    const asked: string[] = [];
    const context = { font: "", measureText: (words: string) => (asked.push(words), { width: words.length * 32, actualBoundingBoxRight: 0 }) };
    vi.stubGlobal("OffscreenCanvas", class { getContext = () => context; });
    vi.resetModules();
    const here = await import("@/core/report-pdf/letters");
    const alone = here.textWidth("दूध", 10);
    // Three signs of 32 points in letters of 80, drawn a little smaller, with some room at both sides.
    expect(alone).toBeCloseTo((3 * 32) / 80 * 10 * here.OTHER_SIZE + 2 * here.OTHER_SIDE * 10, 5);
    expect(here.textWidth("Milk दूध 5", 10)).toBeCloseTo(here.textWidth("Milk  5", 10) + alone, 5);
    expect(here.textWidth("दूध", 10, true)).toBeCloseTo(alone, 5);
    expect(asked).toEqual(["दूध", "दूध"]);
    vi.unstubAllGlobals();
  });

  it("gives the signs over and under a Hindi letter no room of their own", () => {
    expect(textWidth("कु", 10)).toBe(textWidth("क", 10));
    expect(textWidth("का", 10)).toBeGreaterThan(textWidth("क", 10));
  });

  it("leaves out little pictures, which would only be blots on paper", () => {
    expect(cleanWords("\u{1f3e0} Home loan \u2764\ufe0f")).toBe("Home loan");
    expect(cleanWords("Salary \u2705 paid")).toBe("Salary paid");
    expect(cleanWords("\u{1f468}\u200d\u{1f469}\u200d\u{1f467} Family")).toBe("Family");
    expect(cleanWords("Flat 1\ufe0f\u20e3")).toBe("Flat 1");
    // Nothing else to call it by, and what belongs to Hindi letters stays.
    expect(cleanWords("\u{1f697}")).toBe("\u{1f697}");
    expect(cleanWords("\u0915\u094d\u200d\u0937")).toBe("\u0915\u094d\u200d\u0937");
  });
});
