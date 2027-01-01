"use client";

import { PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { EmptyState } from "@/components/PageHeader";
import { BlocksSkeleton } from "@/components/Skeletons";
import { SortButton } from "@/components/SortButton";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { Box, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { EntryActions, ImportTransactionsButton, useFYWatch } from "@/core";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { pageRoom } from "@/core/layout/constants";
import { RecurringButton } from "@/core/recurring/RecurringDialog";
import { tokens } from "@/core/theme/theme";
import { type SortState, nextSort, sortRows } from "@/core/utils/sortRows";
import type { Voucher } from "@/core/voucher/_schema";
import { EntriesTable } from "@/core/voucher/components/EntriesTable";
import { EntryBlocks, FEW_IN_A_MONTH } from "@/core/voucher/components/EntryBlocks";
import { ManyEntriesButton } from "@/core/voucher/components/ManyEntriesButton";
import { VoucherCard } from "@/core/voucher/components/VoucherCard";
import { OPENING, daySections, sidesOf } from "@/core/voucher/dayBook";
import { useEntryNotes } from "@/core/voucher/useEntryNotes";
import { useYearVouchers } from "@/core/year/hooks";
import { fireDate, fireDateString } from "@/schema-utils";
import { ReceiptLongOutlined, UnfoldLess, UnfoldMore } from "@mui/icons-material";
import { useMediaQuery } from "@mui/material";
import { useCallback, useMemo, useState } from "react";

type SortKey = "date" | "kind" | "dr" | "cr" | "narration" | "amount";
type Sort = `${SortKey}:${"asc" | "desc"}`;

const SORTS: [Sort, string][] = [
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

const KIND = { simple: "Entry", open: "Opening", close: "Closing", carry: "Carry" } as const;
export default function TransactionsPage() {
  const ready = useYearVouchers();
  const fy = useFYWatch();
  const phone = usePhoneLayout();
  const cards = useMediaQuery("(max-width:699.95px)", { noSsr: true });
  const [typed, setFilter] = useState("");
  // Spaces alone look for nothing.
  const filter = typed.trim();
  const [sort, setSort] = useState<Sort>("date:asc");

  const books = useMemo(
    () => new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, { name: book.name, href: `/company/${fy.id}/${book.recordType === "account-book" ? "account" : "ledger"}/${book.id}` }])),
    [fy.accounts, fy.ledgers, fy.id]
  );
  const bookOf = useCallback(
    (id: string, type: string) => (type === "capital" ? { name: "Capital A/c", href: "/company/" + fy.id } : books.get(id) ?? { name: "Missing book", href: "/company/" + fy.id }),
    [books, fy.id]
  );
  const partOf = useEntryNotes(useMemo(() => fy.transactions.filter((row) => row.transacionCategory === "simple"), [fy.transactions]));

  const all = useMemo(() => [...fy.transactions].sort((left, right) => fireDate(left.date).getTime() - fireDate(right.date).getTime()), [fy.transactions]);
  const rows = useMemo(() => {
    const nameOf = (side?: { id: string; type: string }) => (side ? bookOf(side.id, side.type).name : null);
    const found = filter
      ? all.filter((row) => {
          const { debit, credit } = sidesOf(row);
          return rowMatches(filter, row.particular, row.reference, row.amount, fireDateString(row.date), nameOf(debit), nameOf(credit), KIND[row.transacionCategory]);
        })
      : all;
    // Dates oldest first is the stored order; the others sort a copy.
    if (sort === "date:asc") return found;
    const [key, dir] = sort.split(":") as [SortKey, "asc" | "desc"];
    return sortRows(found, { key, dir } as SortState<SortKey>, (row) => {
      if (key === "date") return fireDate(row.date).getTime();
      if (key === "kind") return KIND[row.transacionCategory];
      if (key === "amount") return row.amount;
      if (key === "narration") return row.particular || row.reference || "";
      return nameOf(sidesOf(row)[key === "dr" ? "debit" : "credit"]);
    });
  }, [all, filter, sort, bookOf]);
  // Only for cards is a heading for one or two entries wasted room; months are there to be closed.
  const sections = useMemo(() => daySections(rows, sort === "date:asc" ? "asc" : sort === "date:desc" ? "desc" : null, cards ? FEW_IN_A_MONTH : 0), [rows, sort, cards]);

  /** The parts that were opened or closed. The openings are closed at first: they are known from the books and rarely change. */
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  // Searched for, all that is found is shown.
  const canFold = !filter && sections.some((section) => section.title);
  const isClosed = (title: string) => canFold && !!title && (closed[title] ?? (title === OPENING && sections.length > 1));
  const allClosed = canFold && sections.every((section) => !section.title || isClosed(section.title));
  const parts = sections.map((section) => ({
    ...section,
    folded: isClosed(section.title),
    onFold: canFold ? () => setClosed({ ...closed, [section.title]: !isClosed(section.title) }) : undefined,
  }));
  const foldAll = allClosed ? "Open all months" : "Close all months";
  const tools = (
    <>
      <ManyEntriesButton />
      <RecurringButton />
      <ImportTransactionsButton />
    </>
  );
  const [sortKey, sortDir] = sort.split(":") as [SortKey, "asc" | "desc"];
  const word = SORTS.find(([key]) => key === sort)![1];
  return (
    <Box sx={pageRoom}>
      <PageHeader
        title="Entries"
        subtitle={!ready ? "Opening the entries…" : all.length ? `${all.length.toLocaleString("en-IN")} ${all.length === 1 ? "entry" : "entries"}, ${word[0].toLowerCase()}${word.slice(1)}` : undefined}
      />
      {all.length ? (
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: { xs: 0.75, md: 1 } }}>
          <ListFilter value={typed} onChange={setFilter} placeholder={phone ? "Book, narration, amount, date" : "Filter: book, narration, amount, date"} count={rows.length} />
          <SortButton named={!phone} options={SORTS} value={sort} onChange={setSort} />
          {canFold ? (
            <Tip title={foldAll}>
              <IconButton aria-label={foldAll} onClick={() => setClosed(Object.fromEntries(sections.map((section) => [section.title, !allClosed])))} sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "12px", bgcolor: tokens.soft }}>
                {allClosed ? <UnfoldMore fontSize="small" /> : <UnfoldLess fontSize="small" />}
              </IconButton>
            </Tip>
          ) : null}
          {phone ? (
            <ToolbarMenu label="More for entries">{tools}</ToolbarMenu>
          ) : (
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ ml: "auto", flexShrink: 0 }}>
              {tools}
            </Stack>
          )}
        </Stack>
      ) : null}
      {!ready ? (
        <BlocksSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<ReceiptLongOutlined />}
          title="No entries yet"
          action={
            <Stack direction="row" flexWrap="wrap" justifyContent="center" gap={0.75}>
              {tools}
            </Stack>
          }
        >
          Press New entry, type a list with Many entries, or bring in a whole list from Excel.
        </EmptyState>
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          No entry matches “{filter}”.
        </Typography>
      ) : cards ? (
        <EntryBlocks sections={parts} reset={`${sort}:${filter}`} deps={[bookOf, partOf, fy.locked]}>
          {(row: Voucher, title) => (
            <VoucherCard key={row.id} row={row} bookOf={bookOf} note={partOf.get(row.id)} noKind={title === OPENING}>
              <EntryActions entry={row} openBooks />
            </VoucherCard>
          )}
        </EntryBlocks>
      ) : (
        <EntriesTable
          sections={parts}
          reset={`${sort}:${filter}`}
          deps={[bookOf, partOf, fy.locked]}
          sort={{ key: sortKey, dir: sortDir }}
          onSort={(key) => {
            const next = nextSort({ key: sortKey, dir: sortDir }, key, key === "amount" ? "desc" : "asc");
            setSort(`${next.key}:${next.dir}`);
          }}
          bookOf={bookOf}
          noteOf={(row) => partOf.get(row.id)}
          actions={(row) => <EntryActions entry={row} openBooks />}
        />
      )}
    </Box>
  );
}
