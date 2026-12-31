"use client";

import { EmptyState } from "@/components/PageHeader";
import { BookSkeleton } from "@/components/Skeletons";
import { LedgerToolbar } from "@/core";
import { BookPage } from "@/core/book/BookPage";
import { PartyTools } from "@/core/book/PartyTools";
import { ManyEntriesButton } from "@/core/voucher/components/ManyEntriesButton";
import { useLedgerBookEntries } from "@/core/year/hooks";

export default function LedgerBookPage({ bookId }: { bookId: string }) {
  const { book, fy, loading } = useLedgerBookEntries(bookId);

  if (loading) return <BookSkeleton />;
  if (!book || !fy) return <EmptyState title="Book not found">This book was deleted or is not part of this year.</EmptyState>;

  return (
    // Another book starts afresh: the whole year, nothing filtered or ticked.
    <BookPage key={book.id} book={book} fy={fy}>
      <LedgerToolbar pushOnDelete ledger={book} />
      <PartyTools book={book} />
      <ManyEntriesButton book={book} />
    </BookPage>
  );
}
