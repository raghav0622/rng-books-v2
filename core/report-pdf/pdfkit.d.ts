/** Only what core/report-pdf/pdfFile.ts uses; the package brings no types of its own. */
declare module "@react-pdf/pdfkit" {
  export type PdfRef = { id: number; data: Record<string, unknown>; end(chunk?: Uint8Array): void };
  export type PdfFont = { id: string; /** For every letter its number in the file, in four hex digits. */ encode(text: string): [codes: string[], positions: unknown[]]; ref(): PdfRef; /** The font as it was read from its file. */ font: { characterSet: number[] }; widthOfString(text: string, size: number): number };
  type OutlineItem = { addItem(title: string, options: { pageNumber: number; top?: number; left?: number; zoom?: number; expanded?: boolean }): OutlineItem };
  export default class PDFDocument {
    constructor(options: { autoFirstPage?: boolean; margin?: number; compress?: boolean; info?: Record<string, string>; lang?: string });
    page: { height: number; fonts: Record<string, PdfRef>; xobjects: Record<string, PdfRef> };
    outline: OutlineItem;
    _font: PdfFont;
    on(event: "data", listener: (chunk: Uint8Array) => void): void;
    on(event: "end", listener: () => void): void;
    on(event: "error", listener: (error: Error) => void): void;
    registerFont(name: string, file: ArrayBuffer | Uint8Array): this;
    font(name: string): this;
    addPage(options: { size: [number, number]; margin: number }): this;
    addContent(data: string): this;
    ref(data: Record<string, unknown>): PdfRef;
    goTo(x: number, y: number, w: number, h: number, name: string): this;
    addNamedDestination(name: string, fit: "XYZ", x: number | null, y: number | null, zoom: number | null): void;
    end(): void;
  }
}
