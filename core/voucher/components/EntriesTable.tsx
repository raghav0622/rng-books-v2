"use client";

import { RowChunks } from "@/components/LongList";
import { Amount, Box } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { figure, tokens } from "@/core/theme/theme";
import { currency, fireDateString } from "@/schema-utils";
import { Link as MuiLink, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel } from "@mui/material";
import type { ReactNode } from "react";
import { BlockTitle } from "../../group/Block";
import { balanceColor } from "../../utils/drcr";
import type { SortState } from "../../utils/sortRows";
import type { Voucher } from "../_schema";
import { type EntrySide, OPENING, entryTone, sidesOf } from "../dayBook";
import { type EntrySection, chunksOf, useDrawn } from "./EntryBlocks";
import { type BookLink, entryWords } from "./VoucherCard";

export type EntrySortKey = "date" | "dr" | "cr" | "narration" | "amount";
const COLUMNS: { key: EntrySortKey; label: string; width?: string; right?: boolean }[] = [
  { key: "date", label: "Date", width: "88px" },
  { key: "dr", label: "Dr book", width: "20%" },
  { key: "cr", label: "Cr book", width: "20%" },
  { key: "narration", label: "Narration" },
  { key: "amount", label: "Amount", width: "128px", right: true },
];

/**
 * All entries of the year in one table, so that its columns stand under each
 * other from April to March. The heading of a month opens and closes it. Green
 * came in, red went out; what only moved between two of the same kind is neither.
 */
export function EntriesTable({
  sections,
  reset,
  deps,
  sort,
  onSort,
  bookOf,
  noteOf,
  actions,
}: {
  sections: EntrySection<Voucher>[];
  reset: string;
  /** Everything a row is drawn with besides the entry. */
  deps: unknown[];
  sort: SortState<string>;
  onSort: (key: EntrySortKey) => void;
  bookOf: (id: string, type: string) => BookLink;
  noteOf: (row: Voucher) => string | undefined;
  actions: (row: Voucher) => ReactNode;
}) {
  const { shown, end } = useDrawn(sections, reset);
  const bookCell = (side?: EntrySide) => {
    const book = side && bookOf(side.id, side.type);
    return (
      <TableCell sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
        {book ? <MuiLink component={Link} href={book.href} underline="hover" color="inherit">{book.name}</MuiLink> : null}
      </TableCell>
    );
  };
  return (
    <>
      <Table
        size="small"
        sx={{
          tableLayout: "fixed",
          "& .MuiTableCell-root": { py: 0.25, px: 1.25, fontSize: 14, lineHeight: 1.35, borderColor: tokens.line },
          "& .MuiTableCell-head": { py: 0.75, fontSize: 13, whiteSpace: "nowrap", bgcolor: tokens.soft, borderBottom: 0, "&:first-of-type": { borderRadius: "12px 0 0 12px" }, "&:last-of-type": { borderRadius: "0 12px 12px 0" } },
          "& .MuiIconButton-root": { p: 0.5, my: "-4px" },
          "& .MuiTableRow-root[data-entry-row]:nth-of-type(odd)": { bgcolor: tokens.pale },
          "& .MuiTableRow-root[data-entry-row]:hover": { bgcolor: tokens.glow },
        }}
      >
        <TableHead>
          <TableRow>
            {COLUMNS.map(({ key, label, width, right }) => (
              <TableCell key={key} align={right ? "right" : undefined} sortDirection={sort.key === key ? sort.dir : false} sx={{ width }}>
                <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.dir : "asc"} onClick={() => onSort(key)} sx={{ "& .MuiTableSortLabel-icon": { opacity: sort.key === key ? 1 : 0.35 } }}>
                  {label}
                </TableSortLabel>
              </TableCell>
            ))}
            <TableCell sx={{ width: 44 }} />
          </TableRow>
        </TableHead>
        {shown.map(({ title, rows, folded, onFold, drawn }) => (
          <TableBody key={title} aria-label={title || "Entries"}>
            {title ? (
              <TableRow>
                <TableCell colSpan={COLUMNS.length + 1} component="th" scope="rowgroup" sx={{ "&&": { px: 0, pt: 0.75, pb: 0.25, borderBottom: 0 } }}>
                  <Box sx={{ borderRadius: "10px", bgcolor: tokens.soft, px: 0.75 }}>
                    <BlockTitle open={!folded} onClick={onFold} end={`${rows.length} ${rows.length === 1 ? "entry" : "entries"}`}>
                      {title}
                    </BlockTitle>
                  </Box>
                </TableCell>
              </TableRow>
            ) : null}
            <RowChunks
              {...chunksOf(rows, drawn)}
              deps={[...deps, title]}
              render={(row: Voucher) => {
                const { debit, credit } = sidesOf(row);
                const tone = entryTone(row);
                return (
                  <TableRow key={row.id} data-entry-row tabIndex={0} aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{fireDateString(row.date)}</TableCell>
                    {bookCell(debit)}
                    {bookCell(credit)}
                    <TableCell sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>{entryWords(row, noteOf(row), title === OPENING)}</TableCell>
                    <TableCell align="right" sx={{ ...figure, "&&": { fontSize: 15.5 }, whiteSpace: "nowrap", color: tone ? balanceColor(tone) : undefined }}>
                      <Amount value={row.amount} dc={debit && credit ? undefined : debit ? "Dr" : "Cr"} />
                    </TableCell>
                    <TableCell align="right" sx={{ "&&": { px: 0.5 } }}>{actions(row)}</TableCell>
                  </TableRow>
                );
              }}
            />
          </TableBody>
        ))}
      </Table>
      {end}
    </>
  );
}
