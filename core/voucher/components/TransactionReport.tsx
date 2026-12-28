"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import { Check, Close, DeleteOutline } from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  styled,
} from "@mui/material";
import { Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { RowChunks, usePhoneLayout, useRowWindow, useTightLayout } from "@/components/LongList";
import { SortButton } from "@/components/SortButton";
import dayjs from "dayjs";
import React, { useEffect, useMemo, useState } from "react";
import {
  FyPeriod,
  PeriodChips,
  filterBookEntries,
  fyPeriodChips,
  openingBeforePeriod,
  periodDebitCredit,
} from "../../book";
import { useAccountAPI } from "../../account";
import { Company } from "../../company";
import { FY } from "../../fy";
import { useLedgerAPI } from "../../ledger";
import { drCr, kindOfRecord, money, toBy } from "../../utils/drcr";
import { Book, useBookEntryAPI } from "../_book-api";
import { BookEntry, SimpleVoucher } from "../_schema";
import { useEntryNotes } from "../useEntryNotes";
import { EntryActions } from "./EntryActions";
import { MassEditTransactions } from "./MassEditTransactions";
import { BookSummaryTable } from "../../book/BookSummaryTable";
import { DeleteEntriesDialog } from "./DeleteEntriesDialog";
import { ListFilter, rowMatches } from "../../keyboard/ListFilter";
import { useFYWatch } from "../../state";
import { EntrySortKey, SERIAL_ORDER, isSerialOrder, sortEntries } from "../../book/sortEntries";
import { nextSort } from "../../utils/sortRows";
import { ruledOff } from "../../theme/theme";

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

type BasicTableProps = { book: Book; fy: FY & { company: Company } };
const StyledTableRow = styled(TableRow)(({ theme }) => ({
  "&&:hover": { backgroundColor: theme.palette.action.selected },
  "&:nth-of-type(even)": {
    backgroundColor: theme.palette.action.hover,
  },
}));

export const TransactionDetail: React.FC<{
  viewer: Book;
  transaction: SimpleVoucher;
}> = ({ viewer, transaction }) => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const primaryBook =
    transaction.primaryBookType === "account-book"
      ? getAccountState(transaction.primaryBook)
      : getLedgerState(transaction.primaryBook);
  const secondaryBook =
    transaction.secondaryBookType === "account-book"
      ? getAccountState(transaction.secondaryBook)
      : getLedgerState(transaction.secondaryBook);

  if (!primaryBook || !secondaryBook) {
    return null;
  }

  const other = viewer.id === primaryBook.id ? secondaryBook : primaryBook;
  const side = drCr(transaction.type === "CR" ? 1 : -1, kindOfRecord(viewer.recordType));

  return (
    <>
      {toBy(side) + " "}
      <b>{other.name}</b>
    </>
  );
};
export const TransactionReport: React.FC<BasicTableProps> = ({ fy, book }) => {
  const allTransactions = book.transactions;
  const [period, setPeriod] = useState<FyPeriod>({ kind: "fy", id: "fy" });
  const chips = useMemo(
    () => fyPeriodChips(fy.name, fy.fyStart, fy.fyEnd),
    [fy.name, fy.fyStart, fy.fyEnd]
  );
  const periodRows = useMemo(
    () => filterBookEntries(allTransactions, period, fy.fyStart, fy.fyEnd),
    [allTransactions, period, fy.fyStart, fy.fyEnd]
  );
  const totals = useMemo(() => periodDebitCredit(periodRows), [periodRows]);
  const partOf = useEntryNotes(allTransactions as BookEntry[]);
  const year = useFYWatch();
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState(SERIAL_ORDER);
  const bookNames = useMemo(() => {
    const names = new Map<string, string>();
    year.accounts.forEach((b) => names.set(b.id, b.name));
    year.ledgers.forEach((b) => names.set(b.id, b.name));
    return names;
  }, [year.accounts, year.ledgers]);
  const transactions = useMemo(() => {
    const otherBook = (row: BookEntry) =>
      row.secondaryBook ? bookNames.get(row.primaryBook === book.id ? row.secondaryBook : row.primaryBook) : null;
    const drType = kindOfRecord(book.recordType) === "account" ? "CR" : "DR";
    const sorted = sortEntries(periodRows, sort, { drType, otherBook });
    if (!filter.trim()) return sorted;
    return sorted.filter((row) =>
      rowMatches(
        filter,
        row.particular,
        row.reference,
        row.amount,
        "#" + row.serial,
        fireDateString(row.date),
        otherBook(row)
      )
    );
  }, [filter, sort, periodRows, bookNames, book.id, book.recordType]);
  const opening = useMemo(
    () => openingBeforePeriod(allTransactions, period, fy.fyStart, fy.fyEnd),
    [allTransactions, period, fy.fyStart, fy.fyEnd]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [askDelete, setAskDelete] = useState(false);

  useEffect(() => {
    setSelectedIds([]);
    setNotice(null);
    setPeriod({ kind: "fy", id: "fy" });
    setFilter("");
    setSort(SERIAL_ORDER);
  }, [book.id]);
  const selected = transactions.filter((row) => selectedIds.includes(row.id));
  const allSelected =
    transactions.length > 0 && selected.length === transactions.length;

  const editsLocked = book.locked || !!fy.locked;

  const closingBalance =
    periodRows.length > 0
      ? periodRows[periodRows.length - 1].nextBalance
      : opening;
  const summaryRows = useMemo(() => periodRows.filter((row) => row.transacionCategory !== "open"), [periodRows]);
  // Indian columns: Dr first, then Cr. For an account a CR entry (money in)
  // is a Dr; for a ledger a DR entry is a Dr. Only labels move, not values.
  const kind = kindOfRecord(book.recordType);
  const drType = kind === "account" ? "CR" : "DR";
  const crType = kind === "account" ? "DR" : "CR";
  const drTotal = kind === "account" ? totals.credit : totals.debit;
  const crTotal = kind === "account" ? totals.debit : totals.credit;
  const drCount = kind === "account" ? totals.credits : totals.debits;
  const crCount = kind === "account" ? totals.debits : totals.credits;
  const phone = usePhoneLayout();
  const tight = useTightLayout();
  const { count, end } = useRowWindow(transactions.length, `${book.id}:${period.kind}:${period.id}:${filter}:${sort.key}:${sort.dir}`);
  const sortBy = (key: EntrySortKey) =>
    setSort((current) => nextSort(current, key, key === "dr" || key === "cr" ? "desc" : "asc"));
  const head = (key: EntrySortKey, label: string, align?: "right") => (
    <TableCell align={align} sortDirection={sort.key === key ? sort.dir : false}>
      <TableSortLabel
        active={sort.key === key}
        direction={sort.key === key ? sort.dir : "asc"}
        onClick={() => sortBy(key)}
        // The arrow is faint on every column, so it is clear they can be sorted.
        sx={{ "& .MuiTableSortLabel-icon": { opacity: sort.key === key ? 1 : 0.35, display: tight && sort.key !== key ? "none" : undefined } }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
  const inOrder = isSerialOrder(sort);
  const { moveEntryUp, moveEntryDown } = useBookEntryAPI();
  /** Two entries of one date can change places, while the list shows that order. None goes above the opening balance. */
  const movesOf = (row: BookEntry) => {
    if (editsLocked || !inOrder || row.transacionCategory !== "simple") return undefined;
    const sameDate = (serial: number) => {
      const other = book.transactions[serial - 1];
      return !!other && dayjs(fireDate(other.date)).isSame(fireDate(row.date));
    };
    const afterOpening = book.transactions[row.serial - 2]?.transacionCategory === "open";
    return {
      up: !afterOpening && sameDate(row.serial - 1) ? () => moveEntryUp(book, row) : undefined,
      down: sameDate(row.serial + 1) ? () => moveEntryDown(book, row) : undefined,
    };
  };
  const toggle = (id: string) =>
    setSelectedIds((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));
  const typeColor = (type: string) => (type === "CR" ? "success.main" : "error.main");

  return (
    <Stack gap={1.5}>
      {/* One row where there is room for both. */}
      <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between" flexWrap="wrap">
      <PeriodChips chips={chips} value={period} onChange={setPeriod} />
      {allTransactions.length > 0 ? (
        <Stack direction="row" gap={1} alignItems="center" sx={{ flex: "1 1 240px", maxWidth: { lg: 330 } }}>
          <ListFilter value={filter} onChange={setFilter} placeholder="Filter: narration, book, amount" count={transactions.length} />
          <SortButton
            options={SORTS}
            value={`${sort.key}:${sort.dir}`}
            onChange={(value) => {
              const [key, dir] = value.split(":") as [EntrySortKey, "asc" | "desc"];
              setSort({ key, dir });
            }}
          />
        </Stack>
      ) : null}
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" },
          border: 1,
          borderColor: "divider",
          borderRadius: 3,
          bgcolor: "background.paper",
          overflow: "hidden",
        }}
      >
        {[
          { label: "Opening", value: money(opening, kind), color: opening >= 0 ? "success.main" : "error.main" },
          { label: "Debit", count: drCount, value: currency(drTotal), color: typeColor(drType) },
          { label: "Credit", count: crCount, value: currency(crTotal), color: typeColor(crType) },
          { label: "Closing", value: money(closingBalance, kind), color: closingBalance >= 0 ? "success.main" : "error.main" },
        ].map((stat, index) => (
          <Box
            key={stat.label}
            sx={{
              px: { xs: 1.25, md: 1.75 },
              py: 1,
              borderLeft: { xs: index % 2 ? "1px solid #E6E2DA" : "none", sm: index ? "1px solid #E6E2DA" : "none" },
              borderTop: { xs: index > 1 ? "1px solid #E6E2DA" : "none", sm: "none" },
              minWidth: 0,
            }}
          >
            <Typography sx={{ fontSize: 12.5, lineHeight: 1.4, color: "text.secondary" }}>
              {stat.label}
              {stat.count !== undefined ? (
                <Box component="span" sx={{ ml: 0.5, color: "text.disabled" }}>
                  · {stat.count}
                </Box>
              ) : null}
            </Typography>
            <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: 15.5, md: 17 }, lineHeight: 1.4, letterSpacing: "-0.01em", color: stat.color }}>
              {stat.value}
            </Typography>
          </Box>
        ))}
      </Box>

      {summaryRows.length > 0 ? (
        <BookSummaryTable
          bookId={book.id}
          kind={kindOfRecord(book.recordType)}
          entries={summaryRows}
          opening={opening}
          closing={closingBalance}
          names={bookNames}
        />
      ) : null}
      {transactions.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          {filter ? `No entry matches “${filter}”.` : "No entries in this period."}
        </Typography>
      ) : null}
      {selected.length > 0 && !editsLocked ? (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            position: "sticky",
            bottom: { xs: 92, md: 16 },
            zIndex: 5,
            order: 10,
            alignSelf: "center",
            px: 1,
            py: 0.75,
            borderRadius: 99,
            bgcolor: "rgba(255,255,255,.96)",
            border: "1px solid #E6E2DA",
            backdropFilter: "blur(10px)",
            boxShadow: "0 2px 6px rgba(52,40,20,.06), 0 14px 34px -12px rgba(52,40,20,.35)",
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
          <Typography sx={{ fontWeight: 700, fontSize: 13.5, pr: 0.5 }}>
            {selected.length} selected
          </Typography>
          <Button
            size="small"
            disabled={allSelected}
            onClick={() => setSelectedIds(transactions.map((row) => row.id))}
          >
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
          <DeleteEntriesDialog
            open={askDelete}
            entries={selected}
            title={`Delete ${selected.length} selected?`}
            onClose={() => setAskDelete(false)}
            onDone={() => setSelectedIds([])}
          />
        </Stack>
      ) : null}
      {notice ? (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}
      {phone ? (transactions.length > 0 ? (
        <Box
          sx={{
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <RowChunks rows={transactions} count={count} deps={[year, book, selectedIds, editsLocked, inOrder]} render={(row: BookEntry) => {
            const isSelected = selectedIds.includes(row.id);
            return (
              <Stack
                key={row.id}
                data-entry-row
                tabIndex={0}
                aria-label={`Entry ${row.serial}, ${currency(row.amount).trim()}`}
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{
                  px: 1.25,
                  py: 0.9,
                  bgcolor: isSelected ? "action.selected" : "transparent",
                  "& + &": { borderTop: "1px solid", borderColor: "divider" },
                }}
                // Once one is ticked, a tap anywhere ticks the others; before that it edits.
                onClick={editsLocked || !selectedIds.length ? undefined : () => toggle(row.id)}
              >
                <ButtonBase
                  disabled={editsLocked}
                  aria-label={`Select entry ${row.serial}`}
                  aria-pressed={isSelected}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggle(row.id);
                  }}
                  sx={{
                    width: 36,
                    height: 36,
                    flexShrink: 0,
                    borderRadius: "8px",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 12,
                    fontWeight: 700,
                    color: row.type === "CR" ? "success.main" : "error.main",
                    bgcolor: row.type === "CR" ? "success.light" : "error.light",
                  }}
                >
                  {isSelected ? <Check sx={{ fontSize: 18 }} /> : drCr(row.type === "CR" ? 1 : -1, kind)}
                </ButtonBase>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 14.5, fontWeight: 600 }}>
                    {row.secondaryBook ? (
                      <TransactionDetail viewer={book} transaction={row} />
                    ) : (
                      row.particular || "Entry #" + row.serial
                    )}
                  </Typography>
                  {/* Of what payment it is a part would be cut off beside the balance. */}
                  <Typography noWrap={!partOf.has(row.id)} sx={{ fontSize: 12.5, color: "text.secondary" }}>
                    #{row.serial} · {fireDateString(row.date)}
                    {partOf.has(row.id) ? " · " + partOf.get(row.id) : ""}
                    {row.secondaryBook && row.particular ? " · " + row.particular : ""}
                    {row.reference ? " · Ref " + row.reference : ""}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 14.5,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      color: row.type === "CR" ? "success.main" : "error.main",
                    }}
                  >
                    {currency(row.amount)}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}>
                    Bal {money(row.nextBalance, kind)}
                  </Typography>
                </Box>
                <Box onClick={(event) => event.stopPropagation()} sx={{ flexShrink: 0, display: "flex", ml: "0 !important", mr: "-8px !important" }}>
                  <EntryActions entry={row} move={movesOf(row)} clickToEdit={!selectedIds.length} />
                </Box>
              </Stack>
            );
          }} />
        </Box>
      ) : null) : (
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{
          borderRadius: 3,
          borderColor: "divider",
          "& .MuiTableCell-root": { py: 0.6, px: tight ? 0.75 : 1.25, fontSize: 13.25 },
          "& .MuiTableCell-head": { py: 0.7, fontSize: 12.5, whiteSpace: "nowrap" },
          "& .MuiTableCell-paddingCheckbox": tight ? { width: 34, px: 0 } : {},
          "& .MuiIconButton-root": { p: 0.5 },
        }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              {editsLocked ? null : (
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={selected.length > 0 && !allSelected}
                    onChange={() =>
                      setSelectedIds(
                        allSelected ? [] : transactions.map((row) => row.id)
                      )
                    }
                  />
                </TableCell>
              )}
              {head("serial", "#")}
              {head("date", "Date")}
              {head("book", "Particular")}
              {head("dr", "Debit (Dr)", "right")}
              {head("cr", "Credit (Cr)", "right")}
              {head("balance", "Balance", "right")}
              <TableCell align="right" sx={{ width: tight ? "1%" : 170 }}>{tight ? null : "Actions"}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <RowChunks rows={transactions} count={count} deps={[year, book, selectedIds, editsLocked, inOrder, tight]} render={(row: BookEntry) => (
              <StyledTableRow
                key={row.id}
                data-entry-row
                tabIndex={0}
                aria-label={`Entry ${row.serial}, ${currency(row.amount).trim()}`}
              >
                {editsLocked ? null : (
                  <TableCell padding="checkbox" data-no-edit>
                    <Checkbox
                      size="small"
                      inputProps={{ "aria-label": `Select entry ${row.serial}` }}
                      checked={selectedIds.includes(row.id)}
                      onChange={() =>
                        setSelectedIds((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id]
                        )
                      }
                    />
                  </TableCell>
                )}
                <TableCell component="td" scope="row">
                  {row.serial}
                </TableCell>
                <TableCell component="td" scope="row" sx={{ whiteSpace: "nowrap" }}>
                  {fireDateString(row.date)}
                </TableCell>
                <TableCell component="td" scope="row" sx={{ overflowWrap: "anywhere" }}>
                  {row.secondaryBook && (
                    <TransactionDetail viewer={book} transaction={row} />
                  )}
                  {row.particular && (
                    <>
                      {row.secondaryBook ? <br /> : null}
                      {row.particular}
                    </>
                  )}
                  {row.reference ? (
                    <Box component="span" sx={{ color: "text.secondary", fontSize: 12 }}>
                      {row.particular || row.secondaryBook ? " · " : ""}Ref {row.reference}
                    </Box>
                  ) : null}
                  {partOf.has(row.id) ? <Box component="span" sx={{ color: "text.secondary", fontSize: 12 }}> · {partOf.get(row.id)}</Box> : null}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  align="right"
                  sx={{ color: typeColor(drType), fontWeight: 600, whiteSpace: "nowrap" }}
                >
                  {row.type === drType ? currency(row.amount) : ""}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  align="right"
                  sx={{ color: typeColor(crType), fontWeight: 600, whiteSpace: "nowrap" }}
                >
                  {row.type === crType ? currency(row.amount) : ""}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  align="right"
                  sx={{ fontWeight: 700, whiteSpace: "nowrap", color: row.nextBalance >= 0 ? "success.main" : "error.main" }}
                >
                  {money(row.nextBalance, kind)}
                </TableCell>
                <TableCell component="td" scope="row" align="right" sx={{ whiteSpace: "nowrap" }}>
                  <EntryActions entry={row} variant={tight ? "menu" : "row"} move={movesOf(row)} />
                </TableCell>
              </StyledTableRow>
            )} />
            {transactions.length > 0 ? (
              <TableRow sx={{ "& > .MuiTableCell-root": { borderTop: "1px solid #BDB4A4", borderBottom: 0, pt: 0.9, pb: 1 } }}>
                <TableCell
                  colSpan={editsLocked ? 3 : 4}
                  sx={{ fontWeight: 700 }}
                >
                  Period total
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: typeColor(drType), fontWeight: 700 }}
                >
                  {drTotal ? <Box component="span" sx={ruledOff}>{currency(drTotal)}</Box> : ""}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: typeColor(crType), fontWeight: 700 }}
                >
                  {crTotal ? <Box component="span" sx={ruledOff}>{currency(crTotal)}</Box> : ""}
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  <Box component="span" sx={ruledOff}>{money(closingBalance, kind)}</Box>
                </TableCell>
                <TableCell />
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
      )}
      {end}
    </Stack>
  );
};
