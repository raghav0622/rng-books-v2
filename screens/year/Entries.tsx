"use client";

import { PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { EmptyState } from "@/components/PageHeader";
import { BlocksSkeleton } from "@/components/Skeletons";
import { SortButton } from "@/components/SortButton";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { Box, Stack, Typography } from "@/components/ui";
import { EntryActions, ImportTransactionsButton, useFYWatch } from "@/core";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { pageRoom } from "@/core/layout/constants";
import { RecurringButton } from "@/core/recurring/RecurringDialog";
import { type SortState, sortRows } from "@/core/utils/sortRows";
import type { Voucher } from "@/core/voucher/_schema";
import { EntryBlocks, FEW_IN_A_MONTH } from "@/core/voucher/components/EntryBlocks";
import { ManyEntriesButton } from "@/core/voucher/components/ManyEntriesButton";
import { VoucherCard } from "@/core/voucher/components/VoucherCard";
import { OPENING, daySections, sidesOf } from "@/core/voucher/dayBook";
import { useEntryNotes } from "@/core/voucher/useEntryNotes";
import { useYearVouchers } from "@/core/year/hooks";
import { fireDate, fireDateString } from "@/schema-utils";
import { ReceiptLongOutlined } from "@mui/icons-material";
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
  const [filter, setFilter] = useState("");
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
  const sections = useMemo(() => daySections(rows, sort === "date:asc" ? "asc" : sort === "date:desc" ? "desc" : null, FEW_IN_A_MONTH), [rows, sort]);

  // They are known from the books and rarely change: the year's entries come first. Searched for, they are shown.
  const [openingOpen, setOpeningOpen] = useState(false);
  const folded = (title: string) => title === OPENING && !openingOpen && !filter && sections.length > 1;
  const tools = (
    <>
      <ManyEntriesButton />
      <RecurringButton />
      <ImportTransactionsButton />
    </>
  );
  const word = SORTS.find(([key]) => key === sort)![1];
  return (
    <Box sx={pageRoom}>
      <PageHeader
        title="Entries"
        subtitle={!ready ? "Opening the entries…" : all.length ? `${all.length.toLocaleString("en-IN")} ${all.length === 1 ? "entry" : "entries"}, ${word[0].toLowerCase()}${word.slice(1)}` : undefined}
      />
      {all.length ? (
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: { xs: 0.75, md: 1 } }}>
          <ListFilter value={filter} onChange={setFilter} placeholder={phone ? "Book, narration, amount, date" : "Filter: book, narration, amount, date"} count={rows.length} />
          <SortButton named={!phone} options={SORTS} value={sort} onChange={setSort} />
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
      ) : (
        <EntryBlocks
          sections={sections.map((section) => ({
            ...section,
            folded: folded(section.title),
            onFold: section.title === OPENING && !filter && sections.length > 1 ? () => setOpeningOpen(!openingOpen) : undefined,
          }))}
          reset={`${sort}:${filter}`}
          deps={[bookOf, partOf, phone, fy.locked]}
        >
          {(row: Voucher, title) => (
            <VoucherCard key={row.id} row={row} bookOf={bookOf} note={partOf.get(row.id)} narrow={phone || title === OPENING} links={!phone} noKind={title === OPENING}>
              <EntryActions entry={row} openBooks />
            </VoucherCard>
          )}
        </EntryBlocks>
      )}
    </Box>
  );
}
