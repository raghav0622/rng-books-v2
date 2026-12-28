"use client";

import { useYearVouchers } from "@/core/year/hooks";
import {
  EntryActions,
  ImportTransactionsButton,
  useFYWatch,
} from "@/core";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  Container,
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
} from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { RowChunks, usePhoneLayout, useRowWindow } from "@/components/LongList";
import { RecurringButton } from "@/core/recurring/RecurringDialog";
import { PageHeader } from "@/components";
import { ListSkeleton } from "@/components/Skeletons";
import { SortButton } from "@/components/SortButton";
import { drCr, kindOfRecord } from "@/core/utils/drcr";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { useMemo, useState } from "react";
import { SortState, nextSort, sortRows } from "@/core/utils/sortRows";
import { useEntryNotes } from "@/core/voucher/useEntryNotes";

type SortKey = "date" | "kind" | "dr" | "cr" | "narration" | "amount";
const SORT_LABELS: Record<SortKey, string> = {
  date: "Date",
  kind: "Kind",
  dr: "Dr (By)",
  cr: "Cr (To)",
  narration: "Narration",
  amount: "Amount",
};

const SORTS: [`${SortKey}:${"asc" | "desc"}`, string][] = [
  ["date:asc", "Date, oldest first"],
  ["date:desc", "Date, newest first"],
  ["amount:desc", "Amount, largest first"],
  ["amount:asc", "Amount, smallest first"],
  ["dr:asc", "Dr book, A–Z"],
  ["dr:desc", "Dr book, Z–A"],
  ["cr:asc", "Cr book, A–Z"],
  ["cr:desc", "Cr book, Z–A"],
  ["narration:asc", "Narration, A–Z"],
  ["narration:desc", "Narration, Z–A"],
  ["kind:asc", "Kind, A–Z"],
  ["kind:desc", "Kind, Z–A"],
];

const categoryLabel = {
  simple: "Entry",
  open: "Opening",
  close: "Closing",
  carry: "Carry",
} as const;

export default function TransactionsPage() {
  const ready = useYearVouchers();
  const fy = useFYWatch();

  const names = useMemo(
    () => new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book.name])),
    [fy.accounts, fy.ledgers]
  );
  const bookName = (id?: string, type?: string) => {
    if (!id || !type) {
      return null;
    }
    if (type === "capital") {
      return "Capital A/c";
    }
    return names.get(id) ?? "Missing book";
  };

  const bookHref = (id?: string, type?: string) => {
    if (!id || !type) {
      return null;
    }
    if (type === "capital") {
      return "/company/" + fy.id;
    }
    const section = type === "account-book" ? "account" : "ledger";
    return "/company/" + fy.id + "/" + section + "/" + id;
  };

  const partOf = useEntryNotes(useMemo(() => fy.transactions.filter((row) => row.transacionCategory === "simple"), [fy.transactions]));
  const [filter, setFilter] = useState("");
  const allRows = [...fy.transactions].sort((left, right) => {
    const leftTime = fireDate(left.date).getTime();
    const rightTime = fireDate(right.date).getTime();
    return leftTime - rightTime;
  });
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "date", dir: "asc" });
  const sortValue = (row: (typeof allRows)[number], key: SortKey) => {
    switch (key) {
      case "date":
        return fireDate(row.date).getTime();
      case "kind":
        return categoryLabel[row.transacionCategory];
      case "dr": {
        const { debit } = indianSides(row);
        return bookName(debit.id, debit.type);
      }
      case "cr": {
        const { credit } = indianSides(row);
        return bookName(credit.id, credit.type);
      }
      case "narration":
        return row.particular || row.reference || "";
      case "amount":
        return row.amount;
    }
  };
  const filtered = filter
    ? allRows.filter((row) =>
        rowMatches(
          filter,
          row.particular,
          row.reference,
          row.amount,
          fireDateString(row.date),
          bookName(row.primaryBook, row.primaryBookType),
          "secondaryBook" in row ? bookName(row.secondaryBook, row.secondaryBookType) : null,
          categoryLabel[row.transacionCategory]
        )
      )
    : allRows;
  // Dates oldest first is the stored order; other columns sort a copy.
  const rows =
    sort.key === "date" && sort.dir === "asc" ? filtered : sortRows(filtered, sort, sortValue);
  const phone = usePhoneLayout();
  const { count, end } = useRowWindow(rows.length, `${sort.key}:${sort.dir}:${filter}`);
  const sortBy = (key: SortKey) => setSort((current) => nextSort(current, key, key === "amount" ? "desc" : "asc"));
  const head = (key: SortKey, align?: "right") => (
    <TableCell align={align} sortDirection={sort.key === key ? sort.dir : false}>
      <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.dir : "asc"} onClick={() => sortBy(key)}>
        {SORT_LABELS[key]}
      </TableSortLabel>
    </TableCell>
  );

  const tools = (
    <>
      <RecurringButton />
      <ImportTransactionsButton />
    </>
  );
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Entries"
        subtitle={
          !ready
            ? "Opening the entries…"
            : allRows.length === 0
            ? "No entries yet. Import from Excel or post from a book."
            : allRows.length.toLocaleString("en-IN") +
              (allRows.length === 1 ? " entry, " : " entries, ") +
              (sort.key === "date"
                ? sort.dir === "asc"
                  ? "oldest first"
                  : "newest first"
                : `by ${SORT_LABELS[sort.key].toLowerCase()}, ${sort.dir === "asc" ? (sort.key === "amount" ? "smallest" : "A–Z") : sort.key === "amount" ? "largest" : "Z–A"} first`)
        }
        // On wide screens beside the filter, so the entries start one row higher.
        actions={phone || !allRows.length ? tools : undefined}
      />
      {allRows.length > 0 ? (
        <Box sx={{ mb: 1.5 }}>
          <Stack direction="row" gap={1} alignItems="center">
            <ListFilter value={filter} onChange={setFilter} placeholder="Filter: book, narration, amount, date" count={rows.length} />
            <SortButton
              options={SORTS}
              value={`${sort.key}:${sort.dir}`}
              onChange={(value) => {
                const [key, dir] = value.split(":") as [SortKey, "asc" | "desc"];
                setSort({ key, dir });
              }}
            />
            {phone ? null : (
              <Stack direction="row" alignItems="center" gap={1} sx={{ ml: "auto", flexShrink: 0 }}>
                {tools}
              </Stack>
            )}
          </Stack>
        </Box>
      ) : null}
      {!ready ? (
        <ListSkeleton rows={12} />
      ) : filter && rows.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          No entry matches “{filter}”.
        </Typography>
      ) : allRows.length === 0 ? (
        <Box
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            bgcolor: "background.paper",
            px: { xs: 2, sm: 3 },
            py: { xs: 4, sm: 6 },
            textAlign: "center",
          }}
        >
          <Typography variant="h6">No transactions yet</Typography>
          <Typography color="text.secondary">
            Entries made in an account or ledger will show up here.
          </Typography>
        </Box>
      ) : (
        <>
          {phone ? (
          <Stack
            sx={{
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            <RowChunks rows={rows} count={count} deps={[fy]} render={(row) => {
              const { debit, credit } = indianSides(row);

              return (
                <Stack
                  key={row.id}
                  data-entry-row
                  tabIndex={0}
                  aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{
                    pl: 1.5,
                    pr: 0.5,
                    py: 0.9,
                    "& + &": { borderTop: 1, borderColor: "divider" },
                  }}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography noWrap sx={{ fontSize: 14.5, fontWeight: 600 }}>
                      {/* No links here: a tap on the line edits the entry, and ⋮ opens its books. */}
                      {bookName(debit.id, debit.type)}
                      {bookName(debit.id, debit.type) && bookName(credit.id, credit.type) ? (
                        <Box component="span" sx={{ color: "text.disabled", mx: 0.5 }}>←</Box>
                      ) : null}
                      {bookName(credit.id, credit.type)}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 12.5, color: "text.secondary" }}>
                      {fireDateString(row.date)}
                      {/* Nearly every line is a plain entry: only the others say what they are. */}
                      {row.transacionCategory === "simple" ? "" : " · " + categoryLabel[row.transacionCategory]}
                      {partOf.has(row.id) ? " · " + partOf.get(row.id) : ""}
                      {/* "Opening" is said already. */}
                      {row.particular && !(row.transacionCategory === "open" && /^opening balance$/i.test(row.particular)) ? " · " + row.particular : ""}
                      {row.reference ? " · Ref " + row.reference : ""}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 14.5, whiteSpace: "nowrap" }}>
                    {currency(row.amount)}
                  </Typography>
                  <Box sx={{ display: "flex", flexShrink: 0, ml: "0 !important" }}>
                    <EntryActions entry={row} openBooks />
                  </Box>
                </Stack>
              );
            }} />
          </Stack>
          ) : (
          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{
              borderRadius: 3,
              borderColor: "divider",
              overflowX: "auto",
              "& .MuiTableCell-root": { py: 0.6, px: { md: 1, lg: 2 }, fontSize: 13.25 },
              "& .MuiTableCell-head": { py: 0.9, fontSize: 11 },
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  {head("date")}
                  {head("kind")}
                  {head("dr")}
                  {head("cr")}
                  {head("narration")}
                  {head("amount", "right")}
                  <TableCell align="right" sx={{ width: { md: "1%", lg: 84 } }}>
                    <Box component="span" sx={{ display: { md: "none", lg: "inline" } }}>Actions</Box>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <RowChunks rows={rows} count={count} deps={[fy]} render={(row) => {
                  const { debit, credit } = indianSides(row);

                  return (
                    <TableRow
                      key={row.id}
                      hover
                      data-entry-row
                      tabIndex={0}
                      aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
                    >
                      <TableCell sx={{ whiteSpace: "nowrap", color: "text.secondary" }}>
                        {fireDateString(row.date)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Box
                          component="span"
                          sx={{ fontSize: 11.5, fontWeight: 700, px: 0.75, py: 0.25, borderRadius: 1, bgcolor: "#F5F3EF" }}
                        >
                          {categoryLabel[row.transacionCategory]}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <BookCell
                          name={bookName(debit.id, debit.type)}
                          href={bookHref(debit.id, debit.type)}
                        />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <BookCell
                          name={bookName(credit.id, credit.type)}
                          href={bookHref(credit.id, credit.type)}
                        />
                      </TableCell>
                      <TableCell
                        title={row.particular || undefined}
                        sx={{
                          // On a tablet it only takes the room the other columns leave.
                          width: { md: "25%", lg: "auto" },
                          maxWidth: { md: 0, lg: 260 },
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          color: "text.secondary",
                        }}
                      >
                        {[row.particular, row.reference ? "Ref " + row.reference : "", partOf.get(row.id)].filter(Boolean).join(" · ") || "—"}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                      >
                        {currency(row.amount)}
                      </TableCell>
                      <TableCell align="right">
                        <EntryActions entry={row} />
                      </TableCell>
                    </TableRow>
                  );
                }} />
              </TableBody>
            </Table>
          </TableContainer>
          )}
          {end}
        </>
      )}
    </Container>
  );
}

/**
 * Which book sits on the Indian Dr side and which on the Cr side.
 * The primary book's side comes from the entry type and its kind
 * (accounts read money-in as Dr, ledgers read it as Cr); the other book
 * takes the opposite side.
 */
function indianSides(row: {
  type: "CR" | "DR";
  primaryBook?: string;
  primaryBookType?: string;
  secondaryBook?: string;
  secondaryBookType?: string;
}) {
  const primary = { id: row.primaryBook, type: row.primaryBookType };
  const secondary = { id: row.secondaryBook, type: row.secondaryBookType };
  const primarySide =
    row.primaryBookType === "capital"
      ? row.type === "CR" ? "Cr" : "Dr"
      : drCr(row.type === "CR" ? 1 : -1, kindOfRecord(row.primaryBookType));
  return primarySide === "Dr"
    ? { debit: primary, credit: secondary }
    : { debit: secondary, credit: primary };
}

function BookCell({ name, href }: { name: string | null; href: string | null }) {
  if (!name || !href) {
    return <>—</>;
  }

  return (
    <MuiLink component={Link} href={href} underline="hover" color="inherit">
      {name}
    </MuiLink>
  );
}
