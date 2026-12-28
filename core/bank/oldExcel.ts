/**
 * Old Excel files (.xls, Excel 95 to 2003), as many banks still send them.
 * Reads the cells of every sheet as text: nothing else of the file is used.
 */

const LOCKED = "This file has a password. Open it in Excel, save it without the password, and use that file.";
const BROKEN = "This Excel file could not be read. Open it in Excel, save it as .xlsx or .csv, and use that file.";

/* ---------- The box: an .xls file is a small disk with files inside. ---------- */

const FREE = 0xfffffffa;

function openBox(buffer: ArrayBuffer): (name: string) => Uint8Array | null {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const sectorSize = 1 << view.getUint16(30, true);
  const miniSize = 1 << view.getUint16(32, true);
  const sectorAt = (n: number) => (n + 1) * sectorSize;
  const perSector = sectorSize / 4;

  const tables: number[] = [];
  for (let i = 0; i < 109; i += 1) tables.push(view.getUint32(76 + i * 4, true));
  let more = view.getUint32(68, true);
  for (let guard = 0; more < FREE && guard < 10000; guard += 1) {
    for (let i = 0; i < perSector - 1; i += 1) tables.push(view.getUint32(sectorAt(more) + i * 4, true));
    more = view.getUint32(sectorAt(more) + sectorSize - 4, true);
  }
  const next: number[] = [];
  tables
    .filter((sector) => sector < FREE)
    .forEach((sector) => {
      for (let i = 0; i < perSector; i += 1) next.push(view.getUint32(sectorAt(sector) + i * 4, true));
    });

  const chain = (start: number, links: number[]) => {
    const sectors: number[] = [];
    for (let at = start; at < FREE && sectors.length <= links.length; at = links[at] ?? FREE) sectors.push(at);
    return sectors;
  };
  const join = (sectors: number[], size: number, from: Uint8Array, start: (n: number) => number) => {
    const out = new Uint8Array(sectors.length * size);
    sectors.forEach((sector, i) => out.set(from.subarray(start(sector), start(sector) + size), i * size));
    return out;
  };
  const read = (start: number) => join(chain(start, next), sectorSize, bytes, sectorAt);

  const directory = read(view.getUint32(48, true));
  const entries = new DataView(directory.buffer);
  const files: { name: string; start: number; size: number; root: boolean }[] = [];
  for (let at = 0; at + 128 <= directory.length; at += 128) {
    const length = entries.getUint16(at + 64, true);
    if (length < 2 || length > 64) continue;
    let name = "";
    for (let i = 0; i < length - 2; i += 2) name += String.fromCharCode(entries.getUint16(at + i, true));
    files.push({
      name: name.toLowerCase(),
      start: entries.getUint32(at + 116, true),
      size: entries.getUint32(at + 120, true),
      root: directory[at + 66] === 5,
    });
  }

  return (name) => {
    const file = files.find((item) => item.name === name);
    if (!file) return null;
    if (file.size >= view.getUint32(56, true)) return read(file.start).subarray(0, file.size);
    // Small files share sectors inside the root's own stream.
    const root = files.find((item) => item.root);
    if (!root) return null;
    const small = read(root.start);
    const miniTable = read(view.getUint32(60, true));
    const miniView = new DataView(miniTable.buffer);
    const links = Array.from({ length: miniTable.length / 4 }, (_, i) => miniView.getUint32(i * 4, true));
    return join(chain(file.start, links), miniSize, small, (n) => n * miniSize).subarray(0, file.size);
  };
}

/* ---------- The workbook: one record after the other. ---------- */

const REC = {
  formula: 0x0006, end: 0x000a, date1904: 0x0022, password: 0x002f, more: 0x003c, codepage: 0x0042,
  sheet: 0x0085, manyRk: 0x00bd, rich: 0x00d6, xf: 0x00e0, texts: 0x00fc, textRef: 0x00fd,
  number: 0x0203, label: 0x0204, bool: 0x0205, string: 0x0207, rk: 0x027e, format: 0x041e, begin: 0x0809,
};

/** Formats 14–22 and the like are dates in every Excel; the rest is read from the format's text. */
const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 57, 58]);
const isDateFormat = (format: string) =>
  /[dy]/i.test(format.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, ""));

function rkNumber(raw: number) {
  let value: number;
  if (raw & 2) value = raw >> 2;
  else {
    const view = new DataView(new ArrayBuffer(8));
    view.setUint32(4, raw & 0xfffffffc, true);
    value = view.getFloat64(0, true);
  }
  return raw & 1 ? value / 100 : value;
}

function readBook(data: Uint8Array): string[][][] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = (at: number) => view.getUint16(at, true);
  const u32 = (at: number) => view.getUint32(at, true);
  if (u16(0) !== REC.begin) throw new Error(BROKEN);
  /** Excel 97 and later. */
  const modern = u16(4) >= 0x0600;
  let decoder = new TextDecoder("windows-1252");
  let base1904 = false;

  const chars = (at: number, count: number, wide: boolean) => {
    if (!modern) return decoder.decode(data.subarray(at, at + count));
    let text = "";
    for (let i = 0; i < count; i += 1) text += String.fromCharCode(wide ? u16(at + i * 2) : data[at + i]);
    return text;
  };
  /** A text with its length in front, in one record. */
  const text = (at: number, wideCount = true) => {
    const count = wideCount ? u16(at) : data[at];
    const start = at + (wideCount ? 2 : 1);
    return modern ? chars(start + 1, count, (data[start] & 1) === 1) : chars(start, count, false);
  };

  const sheets: number[] = [];
  const formats = new Map<number, string>();
  const styles: number[] = [];
  let texts: string[] = [];

  /** The text table runs over several records, and a text may be cut in the middle. */
  const readTexts = (first: number, length: number) => {
    const parts = [{ at: first, end: first + length }];
    for (let at = first + length; at + 4 <= data.length && u16(at) === REC.more; at += 4 + u16(at + 2)) {
      parts.push({ at: at + 4, end: at + 4 + u16(at + 2) });
    }
    let part = 0;
    let at = first + 8;
    const step = () => {
      part += 1;
      if (part >= parts.length) throw new Error(BROKEN);
      at = parts[part].at;
    };
    const skip = (count: number) => {
      let left = count;
      while (left > 0) {
        const here = Math.min(left, parts[part].end - at);
        at += here;
        left -= here;
        if (left > 0) step();
      }
    };
    const found: string[] = [];
    const total = u32(first + 4);
    while (found.length < total) {
      if (at >= parts[part].end) {
        if (part + 1 >= parts.length) break;
        step();
      }
      let count = u16(at);
      let flags = data[at + 2];
      at += 3;
      let extra = 0;
      if (flags & 8) {
        extra += u16(at) * 4;
        at += 2;
      }
      if (flags & 4) {
        extra += u32(at);
        at += 4;
      }
      let value = "";
      while (count > 0) {
        const size = flags & 1 ? 2 : 1;
        const here = Math.min(count, Math.floor((parts[part].end - at) / size));
        value += chars(at, here, size === 2);
        at += here * size;
        count -= here;
        if (count > 0) {
          // The rest of a cut text starts with its own width mark.
          step();
          flags = data[at];
          at += 1;
        }
      }
      skip(extra);
      found.push(value);
    }
    return found;
  };

  for (let at = 0; at + 4 <= data.length; ) {
    const kind = u16(at);
    const length = u16(at + 2);
    const start = at + 4;
    if (kind === REC.end) break;
    if (kind === REC.password) throw new Error(LOCKED);
    else if (kind === REC.codepage) {
      try {
        decoder = new TextDecoder(`windows-${u16(start)}`);
      } catch {
        // An unknown code page: plain Latin letters still come out right.
      }
    } else if (kind === REC.date1904) base1904 = u16(start) === 1;
    else if (kind === REC.sheet && data[start + 5] === 0) sheets.push(u32(start));
    else if (kind === REC.format) formats.set(u16(start), text(start + 2, modern));
    else if (kind === REC.xf) styles.push(u16(start + 2));
    else if (kind === REC.texts) texts = readTexts(start, length);
    at = start + length;
  }

  const show = (value: number, style: number) => {
    const id = styles[style] ?? 0;
    const format = formats.get(id);
    if (value > 0 && (DATE_IDS.has(id) || (format !== undefined && isDateFormat(format)))) {
      const days = Math.floor(value) + (base1904 ? 1462 : 0);
      return new Date(Date.UTC(1899, 11, 30) + days * 86400000).toISOString().slice(0, 10);
    }
    return String(Number(value.toPrecision(15)));
  };

  return sheets.map((offset) => {
    const rows: string[][] = [];
    const put = (row: number, column: number, value: string) => {
      while (rows.length <= row) rows.push([]);
      while (rows[row].length < column) rows[row].push("");
      rows[row][column] = value;
    };
    let depth = 0;
    let waiting: [number, number] | null = null;
    for (let at = offset; at + 4 <= data.length; ) {
      const kind = u16(at);
      const start = at + 4;
      at = start + u16(at + 2);
      if (kind === REC.begin) depth += 1;
      else if (kind === REC.end) {
        depth -= 1;
        if (depth <= 0) break;
      } else if (depth !== 1) continue; // A chart drawn on the sheet.
      else if (kind === REC.textRef) put(u16(start), u16(start + 2), texts[u32(start + 6)] ?? "");
      else if (kind === REC.label || kind === REC.rich) put(u16(start), u16(start + 2), text(start + 6));
      else if (kind === REC.number) put(u16(start), u16(start + 2), show(view.getFloat64(start + 6, true), u16(start + 4)));
      else if (kind === REC.rk) put(u16(start), u16(start + 2), show(rkNumber(view.getInt32(start + 6, true)), u16(start + 4)));
      else if (kind === REC.manyRk) {
        for (let cell = start + 4, column = u16(start + 2); cell + 6 <= at - 2; cell += 6, column += 1) {
          put(u16(start), column, show(rkNumber(view.getInt32(cell + 2, true)), u16(cell)));
        }
      } else if (kind === REC.bool && data[start + 7] === 0) {
        put(u16(start), u16(start + 2), data[start + 6] ? "TRUE" : "FALSE");
      } else if (kind === REC.formula) {
        const cell: [number, number] = [u16(start), u16(start + 2)];
        if (u16(start + 12) !== 0xffff) put(...cell, show(view.getFloat64(start + 6, true), u16(start + 4)));
        else if (data[start + 6] === 0) waiting = cell;
        else if (data[start + 6] === 1) put(...cell, data[start + 8] ? "TRUE" : "FALSE");
      } else if (kind === REC.string && waiting) {
        put(...waiting, text(start));
        waiting = null;
      }
    }
    return rows;
  });
}

/** The cells of every sheet, row by row. Throws a sentence that can be shown. */
export function readOldExcel(buffer: ArrayBuffer): string[][][] {
  try {
    const find = openBox(buffer);
    const book = find("workbook") ?? find("book");
    if (book) return readBook(book);
    if (find("encryptedpackage")) throw new Error(LOCKED);
    throw new Error(BROKEN);
  } catch (error) {
    if (error instanceof Error && error.message === LOCKED) throw error;
    throw new Error(BROKEN);
  }
}
