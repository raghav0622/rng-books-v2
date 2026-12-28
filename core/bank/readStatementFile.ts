import { ParsedStatement, parseStatementRows, splitDelimited } from "./parseStatement";

function cellToText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) {
    // Excel dates carry no time zone and arrive as UTC midnight.
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "object") {
    const cell = value as { text?: unknown; result?: unknown; richText?: { text: string }[] };
    if (Array.isArray(cell.richText)) return cell.richText.map((part) => part.text).join("");
    if ("result" in cell) return cellToText(cell.result);
    if ("text" in cell) return cellToText(cell.text);
    return "";
  }
  return String(value);
}

async function xlsxRows(buffer: ArrayBuffer): Promise<string[][][]> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook.worksheets.map((sheet) => {
    const rows: string[][] = [];
    for (let r = 1; r <= sheet.rowCount; r += 1) {
      const row = sheet.getRow(r);
      const cells: string[] = [];
      for (let c = 1; c <= sheet.columnCount; c += 1) {
        const cell = row.getCell(c);
        // A merged cell repeats its value in every column; keep only the first.
        cells.push(cell.isMerged && cell.master !== cell ? "" : cellToText(cell.value));
      }
      rows.push(cells);
    }
    return rows;
  });
}

function htmlRows(text: string): string[][] {
  const page = new DOMParser().parseFromString(text, "text/html");
  return Array.from(page.querySelectorAll("tr")).map((row) =>
    Array.from(row.querySelectorAll("td,th")).map((cell) => cell.textContent?.trim() ?? "")
  );
}

/** The first sheet that holds a statement. */
function firstStatement(sheets: string[][][]): ParsedStatement {
  let failure: unknown = new Error("This Excel file has no sheets.");
  for (const rows of sheets) {
    try {
      return parseStatementRows(rows);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

/**
 * Excel (new or old), PDF, CSV or text statement. Many banks name a text or web
 * table ".xls", so the content decides, not the file name. A locked PDF throws
 * PasswordNeeded; the password goes in `password` and is not kept.
 */
export async function readStatementFile(file: File, password?: string): Promise<ParsedStatement> {
  const buffer = await file.arrayBuffer();
  const head = new Uint8Array(buffer.slice(0, 4));
  if (head[0] === 0x50 && head[1] === 0x4b) return firstStatement(await xlsxRows(buffer));
  if (head[0] === 0xd0 && head[1] === 0xcf) return firstStatement((await import("./oldExcel")).readOldExcel(buffer));
  if (head[0] === 0x25 && head[1] === 0x50) return parseStatementRows(await (await import("./readPdf")).readPdf(buffer, password));
  const text = new TextDecoder("utf-8").decode(buffer);
  return parseStatementRows(/<table|<tr/i.test(text) ? htmlRows(text) : splitDelimited(text));
}
