import PDFDocument, { type PdfFont, type PdfRef } from "@react-pdf/pdfkit";
import { OTHER_SIDE, OTHER_SIZE, scripts, textWidth } from "./letters";
import { PAGE } from "./look";
import type { Place } from "./pages";
import type { BoxLook, Corners, Pen } from "./pen";
import { type Stencil, stencilOf } from "./stencil";

export type Paper = {
  title: string;
  author: string;
  /** Each draws one page. */
  pages: ((pen: Pen) => void)[];
  /** Where links and the reader's list of contents lead to. */
  marks?: Place[];
};
/** The two files of letters: core/report-pdf/letters.ts knows how wide they are. */
export type LetterFiles = { text: ArrayBuffer | Uint8Array; bold: ArrayBuffer | Uint8Array };
export const LETTER_FILES = { text: "/font-pdf/anek-text-1.ttf", bold: "/font-pdf/anek-bold-1.ttf" };

const n = (value: number) => String(Math.round(value * 100) / 100);
const colours = new Map<string, string>();
const rgb = (hex: string) => {
  let found = colours.get(hex);
  if (!found) colours.set(hex, (found = [1, 3, 5].map((at) => String(Math.round((parseInt(hex.slice(at, at + 2), 16) / 255) * 1000) / 1000)).join(" ")));
  return found;
};

/** How far a curve's handles stand from its ends, to look like a part of a circle. */
const BEND = 0.4477;
function outline(x: number, y: number, w: number, h: number, round: Corners = 0) {
  const most = Math.min(w, h) / 2;
  const [a, b, c, d] = (typeof round === "number" ? [round, round, round, round] : round).map((size) => Math.min(size, most));
  if (!a && !b && !c && !d) return `${n(x)} ${n(y)} ${n(w)} ${n(h)} re`;
  const [right, end] = [x + w, y + h];
  const to = (px: number, py: number) => `${n(px)} ${n(py)}`;
  const bend = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => ` ${to(x1, y1)} ${to(x2, y2)} ${to(x3, y3)} c`;
  return (
    `${to(x + a, y)} m ${to(right - b, y)} l` +
    (b ? bend(right - b * BEND, y, right, y + b * BEND, right, y + b) : "") +
    ` ${to(right, end - c)} l` +
    (c ? bend(right, end - c * BEND, right - c * BEND, end, right - c, end) : "") +
    ` ${to(x + d, end)} l` +
    (d ? bend(x + d * BEND, end, x, end - d * BEND, x, end - d) : "") +
    ` ${to(x, y + a)} l` +
    (a ? bend(x, y + a * BEND, x + a * BEND, y, x + a, y) : "") +
    " h"
  );
}

type State = { fill: string; stroke: string; thick: number; font: string; size: number };
const FRESH: State = { fill: "", stroke: "", thick: -1, font: "", size: -1 };

/** Writes a page straight in the language of PDF: a report has tens of thousands of words. */
function pagePen(doc: PDFDocument, fonts: { text: PdfFont; bold: PdfFont }, codes: (words: string, bold: boolean) => string, picture: (words: string, bold: boolean) => (Stencil & { name: string; ref: PdfRef }) | null) {
  const out: string[] = [];
  let now = { ...FRESH };
  let writing = false;
  const paint = (operators: string) => {
    if (writing) out.push("ET");
    writing = false;
    out.push(operators);
  };
  const fill = (color: string) => {
    if (now.fill !== color) out.push(`${rgb((now.fill = color))} rg`);
  };
  const stroke = (color: string, thick: number) => {
    if (now.stroke !== color) out.push(`${rgb((now.stroke = color))} RG`);
    if (now.thick !== thick) out.push(`${n((now.thick = thick))} w`);
  };
  const write = (words: string, x: number, base: number, size: number, bold: boolean, color: string) => {
    fill(color);
    if (!writing) out.push("BT");
    writing = true;
    const { id } = bold ? fonts.bold : fonts.text;
    if (now.font !== id || now.size !== size) out.push(`/${(now.font = id)} ${n((now.size = size))} Tf`);
    // The page counts from its top, so the letters are turned upright again.
    out.push(`1 0 0 -1 ${n(x)} ${n(base)} Tm <${codes(words, bold)}> Tj`);
  };
  const put = (words: string, x: number, base: number, size: number, bold: boolean, color: string) => {
    const found = picture(words, bold);
    if (!found) return;
    const scale = (size * OTHER_SIZE) / found.em;
    const [w, h] = [found.width * scale, found.height * scale];
    const left = x + size * OTHER_SIDE - found.before * scale;
    doc.page.xobjects[found.name] = found.ref;
    const said = Array.from({ length: words.length }, (_, i) => ("000" + words.charCodeAt(i).toString(16)).slice(-4)).join("");
    fill(color);
    paint(`/Span <</ActualText <FEFF${said}>>> BDC q ${n(w)} 0 0 ${n(-h)} ${n(left)} ${n(base - found.up * scale + h)} cm /${found.name} Do Q EMC`);
  };
  const pen: Pen = {
    text(words, x, base, size, { bold = false, color = "#000000", to } = {}) {
      if (!words) return;
      let from = to ? x - textWidth(words, size, bold) / (to === "right" ? 1 : 2) : x;
      scripts(words).forEach((part) => {
        (part.other ? put : write)(part.text, from, base, size, bold, color);
        from += textWidth(part.text, size, bold);
      });
    },
    box(x, y, w, h, look: BoxLook) {
      if (look.fill) fill(look.fill);
      if (look.edge) stroke(look.edge, look.thick ?? 1);
      paint(`${outline(x, y, w, h, look.round)} ${look.fill && look.edge ? "B" : look.fill ? "f" : "S"}`);
    },
    line(x1, y1, x2, y2, color, thick) {
      stroke(color, thick);
      paint(`${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`);
    },
    within(x, y, w, h, round, inside) {
      const before = { ...now };
      paint(`q ${outline(x, y, w, h, round)} W n`);
      inside();
      paint("Q");
      now = before;
    },
    link: (x, y, w, h, to) => void doc.goTo(x, y, w, h, to),
  };
  const end = () => {
    if (writing) out.push("ET");
    writing = false;
    doc.page.fonts[fonts.text.id] = fonts.text.ref();
    doc.page.fonts[fonts.bold.id] = fonts.bold.ref();
    doc.addContent(out.join("\n"));
  };
  return { pen, end };
}

const load = async (address: string) => {
  const response = await fetch(new URL(address, self.location.origin));
  if (!response.ok) throw new Error("The letters of the PDF could not be loaded.");
  return response.arrayBuffer();
};
/** The paper as a PDF, in the letters of this app. */
export async function paperBlob(paper: Paper): Promise<Blob> {
  const [text, bold] = await Promise.all([load(LETTER_FILES.text), load(LETTER_FILES.bold)]);
  return new Blob((await pdfFile(paper, { text, bold })) as BlobPart[], { type: "application/pdf" });
}

/** A PDF of the pages, with links, and with a list of its parts at the reader's side where it has many. */
export async function pdfFile({ title, author, pages, marks = [] }: Paper, files: LetterFiles): Promise<Uint8Array[]> {
  const doc = new PDFDocument({ autoFirstPage: false, margin: 0, compress: true, info: { Title: title, Author: author, Creator: "RNG Books" }, lang: "en-IN" });
  const chunks: Uint8Array[] = [];
  const done = new Promise<void>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", resolve);
    doc.on("error", reject);
  });
  doc.registerFont("text", files.text).registerFont("bold", files.bold);
  const fonts = { text: doc.font("text")._font, bold: doc.font("bold")._font };

  const known = { text: new Map<string, string>(), bold: new Map<string, string>() };
  const codes = (words: string, bold: boolean) => {
    const which = bold ? "bold" : "text";
    let said = "";
    for (let i = 0; i < words.length; i += 1) {
      let code = known[which].get(words[i]);
      if (code === undefined) known[which].set(words[i], (code = fonts[which].encode(words[i])[0].join("")));
      said += code;
    }
    return said;
  };
  const pictures = new Map<string, (Stencil & { name: string; ref: PdfRef }) | null>();
  const picture = (words: string, bold: boolean) => {
    const key = (bold ? "b" : "t") + words;
    const known_ = pictures.get(key);
    if (known_ !== undefined) return known_;
    const made = stencilOf(words, bold);
    const ref = made && doc.ref({ Type: "XObject", Subtype: "Image", ImageMask: true, Width: made.width, Height: made.height, BitsPerComponent: 1, Decode: [1, 0] });
    if (made && ref) ref.end(made.bits);
    const found = made && ref ? { ...made, ref, name: "W" + pictures.size } : null;
    pictures.set(key, found);
    return found;
  };

  pages.forEach((draw, at) => {
    doc.addPage({ size: [PAGE.width, PAGE.height], margin: 0 });
    marks.filter((mark) => mark.page === at + 1).forEach((mark) => doc.addNamedDestination(mark.id, "XYZ", null, Math.max(0, PAGE.top + mark.y - 8), null));
    const { pen, end } = pagePen(doc, fonts, codes, picture);
    draw(pen);
    end();
  });

  if (marks.length > 3) {
    const items = new Map<string, typeof doc.outline>();
    marks.forEach((mark) => {
      const place = { pageNumber: mark.page - 1, top: Math.max(0, PAGE.top + mark.y - 8), left: PAGE.width };
      items.set(mark.id, ((mark.under && items.get(mark.under)) || doc.outline).addItem(mark.name, place));
    });
  }
  doc.end();
  await done;
  return chunks;
}
