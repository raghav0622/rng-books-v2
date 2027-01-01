"use client";

import { usePhoneLayout, RowChunks, useRowWindow, useTightLayout } from "@/components/LongList";
import { SortButton } from "@/components/SortButton";
import { Amount, Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { Close, DeleteOutline, ExpandLess, ExpandMore } from "@mui/icons-material";
import { Alert, Button, Checkbox, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, useMediaQuery } from "@mui/material";
import dayjs from "dayjs";
import { type ReactNode, useMemo, useState } from "react";
import type { FY } from "../fy";
import type { Colour } from "../group/colours";
import { ListFilter, rowMatches } from "../keyboard/ListFilter";
import { useFYWatch } from "../state";
import { aboveEdge, ruledOff, tokens } from "../theme/theme";
import { type BookKind, balanceColor, drCr } from "../utils/drcr";
import { nextSort } from "../utils/sortRows";
import { type Book, useBookEntryAPI } from "../voucher/_book-api";
import type { BookEntry } from "../voucher/_schema";
import { DeleteEntriesDialog } from "../voucher/components/DeleteEntriesDialog";
import { EntryActions } from "../voucher/components/EntryActions";
import { MassEditTransactions } from "../voucher/components/MassEditTransactions";
import { useEntryNotes } from "../voucher/useEntryNotes";
import { BookSummary } from "./BookSummary";
import { EntryLine, EntryName, entryNotes, sideOf, useOtherOf } from "./EntryLine";
import { FirstEntries } from "./FirstEntries";
import { periodDebitCredit } from "./periodFilter";
import { type EntrySortKey, SERIAL_ORDER, isSerialOrder, sortEntries } from "./sortEntries";

const SORTS: [`${EntrySortKey}:${"asc" | "desc"}`, string][] = [
  ["serial:asc", "Serial, first to last"],
  ["serial:desc", "Serial, last to first"],
  ["date:asc", "Date, oldest first"],
  ["date:desc", "Date, newest first"],
  ["book:asc", "Book, A–Z"],
  ["book:desc", "Book, Z–A"],
  ["dr:desc", "Debit, largest first"],
  ["dr:asc", "Debit, smallest first"],
  ["cr:desc", "Credit, largest first"],
  ["cr:asc", "Credit, smallest first"],
  ["balance:desc", "Balance, highest first"],
  ["balance:asc", "Balance, lowest first"],
];

const SUMMARY = "rng-books:book-summary-open";
/** As it was left; at first open, but on a phone closed: the entries come first there. */
function summaryOpens() {
  try {
    const saved = localStorage.getItem(SUMMARY);
    return saved ? saved === "1" : !window.matchMedia("(max-width:899.95px)").matches;
  } catch {
    return true;
  }
}

/** Which stored type makes the Dr side: for an account what comes in, for a ledger what goes out. */
const drTypeOf = (kind: BookKind) => (kind === "account" ? "CR" : "DR");

/** The entries of a book in the time chosen above them: their summary, the list, and what can be done with many at once. */
export function BookEntries({ fy, book, kind, rows, opening, closing, colour, tools, listKey }: { fy: FY; book: Book; kind: BookKind; rows: BookEntry[]; opening: number; closing: number; colour: Colour; /** What can be done with the book; on phones it is in the top bar. */ tools?: ReactNode; /** Another one starts the list from its top. */ listKey: string }) {
  const year = useFYWatch();
  const otherOf = useOtherOf(book.id);
  const partOf = useEntryNotes(book.transactions as BookEntry[]);
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState(SERIAL_ORDER);
  const [open, setOpen] = useState(summaryOpens);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [askDelete, setAskDelete] = useState(false);
  /** Nothing but perhaps its opening balance: there is nothing to filter or to sort. */
  const unused = book.transactions.every((row) => row.transacionCategory === "open");
  const filtering = !unused && !!filter.trim();

  const names = useMemo(() => new Map<string, string>([...year.accounts, ...year.ledgers].map((one) => [one.id, one.name])), [year.accounts, year.ledgers]);
  const listed = useMemo(() => {
    const otherBook = (row: BookEntry) => otherOf(row)?.name;
    const sorted = sortEntries(rows, sort, { drType: drTypeOf(kind), otherBook });
    if (!filtering) return sorted;
    return sorted.filter((row) => rowMatches(filter, row.particular, row.reference, row.amount, "#" + row.serial, fireDateString(row.date), otherBook(row)));
  }, [filter, filtering, sort, rows, otherOf, kind]);
  const sums = useMemo(() => {
    const { debit, credit } = periodDebitCredit(listed);
    // Indian columns, Dr first: for an account what came in, for a ledger what went out.
    return kind === "account" ? { Dr: credit, Cr: debit } : { Dr: debit, Cr: credit };
  }, [listed, kind]);
  const summaryRows = useMemo(() => rows.filter((row) => row.transacionCategory !== "open"), [rows]);

  const selected = listed.filter((row) => selectedIds.includes(row.id));
  const allSelected = listed.length > 0 && selected.length === listed.length;
  const toggle = (id: string) => setSelectedIds((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]));
  const editsLocked = book.locked || !!fy.locked;

  const lines = useMediaQuery("(max-width:699.95px)", { noSsr: true });
  const phone = usePhoneLayout();
  const tight = useTightLayout();
  const { count, end } = useRowWindow(listed.length, `${listKey}:${filter}:${sort.key}:${sort.dir}`);
  const inOrder = isSerialOrder(sort);
  const { moveEntryUp, moveEntryDown } = useBookEntryAPI();
  /** Two entries of one date can change places, while the list shows that order. None goes above the opening balance. */
  const movesOf = (row: BookEntry) => {
    if (editsLocked || !inOrder || row.transacionCategory !== "simple") return undefined;
    const sameDate = (serial: number) => {
      const other = book.transactions[serial - 1];
      return !!other && dayjs(fireDate(other.date)).isSame(fireDate(row.date), "day");
    };
    const afterOpening = book.transactions[row.serial - 2]?.transacionCategory === "open";
    return {
      up: !afterOpening && sameDate(row.serial - 1) ? () => moveEntryUp(book, row) : undefined,
      down: sameDate(row.serial + 1) ? () => moveEntryDown(book, row) : undefined,
    };
  };

  const toggleSummary = () => {
    try {
      localStorage.setItem(SUMMARY, open ? "0" : "1");
    } catch {}
    setOpen(!open);
  };

  const head = (key: EntrySortKey, label: string, align?: "right") => (
    <TableCell align={align} sortDirection={sort.key === key ? sort.dir : false}>
      <TableSortLabel
        active={sort.key === key}
        direction={sort.key === key ? sort.dir : "asc"}
        onClick={() => setSort((now) => nextSort(now, key, key === "dr" || key === "cr" ? "desc" : "asc"))}
        // The arrow is faint on every column, so it is clear they can be sorted.
        sx={{ "& .MuiTableSortLabel-icon": { opacity: sort.key === key ? 1 : 0.35, display: tight && sort.key !== key ? "none" : undefined } }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
  const drColor = balanceColor(kind === "account" ? 1 : -1);
  const crColor = balanceColor(kind === "account" ? -1 : 1);
  const money = (value: ReactNode, color?: string, weight = 600) => (
    <TableCell align="right" sx={{ color, fontWeight: weight, whiteSpace: "nowrap", minWidth: tight ? undefined : { xl: 124 } }}>{value}</TableCell>
  );
  const deps = [year, book, selectedIds, editsLocked, inOrder, tight, otherOf, partOf];

  return (
    <Stack gap={1}>
      {!unused || tools ? (
        <Stack direction="row" gap={0.75} alignItems="center">
          {summaryRows.length > 0 ? (
            <ButtonBase
              onClick={toggleSummary}
              // While a word is searched for, the entries found come first.
              disabled={filtering}
              aria-expanded={open && !filtering}
              sx={{ flexShrink: 0, height: 40, pl: 1.5, pr: 1, gap: 0.5, borderRadius: "12px", fontSize: 14.5, fontWeight: 600, bgcolor: tokens.soft, "&:hover": { bgcolor: tokens.softOver }, "&.Mui-disabled": { color: "text.disabled" } }}
            >
              {phone ? "Summary" : "Summary by book"}
              {open && !filtering ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
            </ButtonBase>
          ) : null}
          {tools}
          {!unused ? (
            <Box sx={{ display: "flex", flex: 1, minWidth: 0, justifyContent: "flex-end" }}>
              <ListFilter value={filter} onChange={setFilter} placeholder={lines ? "Filter entries" : "Filter: narration, book, amount"} count={listed.length} />
            </Box>
          ) : null}
          {lines && !unused ? (
            <SortButton
              options={SORTS}
              value={`${sort.key}:${sort.dir}`}
              onChange={(value) => {
                const [key, dir] = value.split(":") as [EntrySortKey, "asc" | "desc"];
                setSort({ key, dir });
              }}
            />
          ) : null}
        </Stack>
      ) : null}

      {open && !filtering && summaryRows.length > 0 ? (
        <BookSummary colour={colour} sideColors={[drColor, crColor]} bookId={book.id} kind={kind} entries={summaryRows} opening={opening} closing={closing} names={names} />
      ) : null}

      {unused ? null : listed.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5, py: 1 }}>
          {filtering ? `No entry matches “${filter}”.` : "No entries in this period."}
        </Typography>
      ) : filtering ? (
        <Typography sx={{ px: 0.5, fontSize: 14, fontWeight: 600 }}>
          Together{" "}
          {sums.Dr || !sums.Cr ? <Box component="span" sx={{ color: drColor }}><Amount value={sums.Dr} dc="Dr" /></Box> : null}
          {sums.Dr && sums.Cr ? ", " : ""}
          {sums.Cr ? <Box component="span" sx={{ color: crColor }}><Amount value={sums.Cr} dc="Cr" /></Box> : null}
        </Typography>
      ) : null}

      {selected.length > 0 && !editsLocked ? (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            position: "sticky",
            bottom: aboveEdge,
            zIndex: 5,
            order: 10,
            alignSelf: "center",
            px: 1,
            py: 0.75,
            borderRadius: 99,
            bgcolor: "#fff",
            boxShadow: tokens.shadowLg,
            maxWidth: "100%",
            overflowX: "auto",
            "& > *": { flexShrink: 0 },
          }}
        >
          <Tip title="Clear the selection">
            <IconButton size="small" aria-label="Clear the selection" onClick={() => setSelectedIds([])}>
              <Close fontSize="small" />
            </IconButton>
          </Tip>
          <Typography sx={{ fontWeight: 700, fontSize: 14, pr: 0.5 }}>{selected.length} selected</Typography>
          <Button size="small" disabled={allSelected} onClick={() => setSelectedIds(listed.map((row) => row.id))}>
            All
          </Button>
          <MassEditTransactions
            book={book}
            selected={selected}
            onDone={(message) => {
              setSelectedIds([]);
              setNotice(message);
            }}
          />
          <Button size="small" color="error" aria-label="Delete the selected entries" onClick={() => setAskDelete(true)} sx={{ minWidth: 0, px: 1 }}>
            <DeleteOutline sx={{ display: { sm: "none" }, fontSize: 21 }} />
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>Delete</Box>
          </Button>
          <DeleteEntriesDialog open={askDelete} entries={selected} title={`Delete ${selected.length} selected?`} onClose={() => setAskDelete(false)} onDone={() => setSelectedIds([])} />
        </Stack>
      ) : null}
      {notice ? (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}

      {listed.length === 0 ? null : lines ? (
        <Box>
          <RowChunks
            rows={listed}
            count={count}
            deps={deps}
            render={(row: BookEntry) => (
              <EntryLine
                key={row.id}
                row={row}
                kind={kind}
                other={otherOf(row)}
                partOf={partOf.get(row.id)}
                selected={selectedIds.includes(row.id)}
                onSelect={editsLocked ? undefined : () => toggle(row.id)}
                // Once one is ticked, a tap anywhere ticks the others; before that it edits.
                onClick={editsLocked || !selectedIds.length ? undefined : () => toggle(row.id)}
              >
                <EntryActions entry={row} move={movesOf(row)} clickToEdit={!selectedIds.length} />
              </EntryLine>
            )}
          />
        </Box>
      ) : (
        <Box sx={{ overflowX: "auto" }}>
          <Table
            size="small"
            sx={{
              "& .MuiTableCell-root": { py: 0.25, px: tight ? 0.75 : 1.25, fontSize: 14, lineHeight: 1.35, borderColor: tokens.line },
              "& .MuiTableCell-head": { py: 0.75, fontSize: 13, whiteSpace: "nowrap", bgcolor: tokens.soft, borderBottom: 0, "&:first-of-type": { borderRadius: "12px 0 0 12px" }, "&:last-of-type": { borderRadius: "0 12px 12px 0" } },
              "& .MuiTableCell-paddingCheckbox": { width: 36, px: 0.25 },
              "& .MuiIconButton-root": { p: 0.5 },
              "& .MuiTableRow-root[data-entry-row]:nth-of-type(even)": { bgcolor: tokens.pale },
              "& .MuiTableRow-root[data-entry-row]:hover": { bgcolor: tokens.glow },
            }}
          >
            <TableHead>
              <TableRow>
                {editsLocked ? null : (
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      inputProps={{ "aria-label": "Select all entries" }}
                      checked={allSelected}
                      indeterminate={selected.length > 0 && !allSelected}
                      onChange={() => setSelectedIds(allSelected ? [] : listed.map((row) => row.id))}
                    />
                  </TableCell>
                )}
                {head("serial", "#")}
                {head("date", "Date")}
                {head("book", "Particular")}
                {head("dr", "Debit (Dr)", "right")}
                {head("cr", "Credit (Cr)", "right")}
                {head("balance", "Balance", "right")}
                <TableCell align="right" sx={{ minWidth: tight || editsLocked ? undefined : 136 }}>{tight || editsLocked ? null : "Actions"}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <RowChunks
                rows={listed}
                count={count}
                deps={deps}
                render={(row: BookEntry) => {
                  const other = otherOf(row);
                  const side = sideOf(row, kind);
                  const notes = entryNotes(row, other, partOf.get(row.id));
                  return (
                    <TableRow key={row.id} data-entry-row tabIndex={0} aria-label={`Entry ${row.serial}, ${currency(row.amount).trim()}`}>
                      {editsLocked ? null : (
                        <TableCell padding="checkbox" data-no-edit>
                          <Checkbox size="small" inputProps={{ "aria-label": `Select entry ${row.serial}` }} checked={selectedIds.includes(row.id)} onChange={() => toggle(row.id)} />
                        </TableCell>
                      )}
                      <TableCell>{row.serial}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{fireDateString(row.date)}</TableCell>
                      <TableCell sx={{ overflowWrap: "anywhere", width: "100%" }}>
                        <Box component="span" sx={{ mr: 1, "& b": { fontWeight: 650 } }}><EntryName row={row} kind={kind} other={other} /></Box>
                        {notes ? <Box component="span" sx={{ color: "text.secondary", fontSize: 13 }}>{notes}</Box> : null}
                      </TableCell>
                      {money(side === "Dr" ? <Amount value={row.amount} /> : "", drColor)}
                      {money(side === "Cr" ? <Amount value={row.amount} /> : "", crColor)}
                      {money(<Amount value={row.nextBalance} dc={drCr(row.nextBalance, kind)} />, balanceColor(row.nextBalance), 700)}
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <EntryActions entry={row} variant={tight ? "menu" : "row"} move={movesOf(row)} />
                      </TableCell>
                    </TableRow>
                  );
                }}
              />
              <TableRow sx={{ "& > .MuiTableCell-root": { borderBottom: 0, pt: 0.9, pb: 1 } }}>
                <TableCell colSpan={editsLocked ? 3 : 4} sx={{ fontWeight: 700 }}>{filtering ? "Total of these entries" : "Period total"}</TableCell>
                {money(sums.Dr ? <Box component="span" sx={ruledOff}><Amount value={sums.Dr} /></Box> : "", drColor, 700)}
                {money(sums.Cr ? <Box component="span" sx={ruledOff}><Amount value={sums.Cr} /></Box> : "", crColor, 700)}
                {money(filtering ? "" : <Box component="span" sx={ruledOff}><Amount value={closing} dc={drCr(closing, kind)} /></Box>, undefined, 700)}
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </Box>
      )}
      {end}
      {unused ? <FirstEntries book={book} kind={kind} /> : null}
    </Stack>
  );
}
