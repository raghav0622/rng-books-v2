"use client";

import { EmptyState } from "@/components/PageHeader";
import { BookSkeleton } from "@/components/Skeletons";
import { AccountToolbar, ImportTransactionsButton } from "@/core";
import { BankMatchButton } from "@/core/bank/BankMatchButton";
import { BookPage } from "@/core/book/BookPage";
import { PartyTools } from "@/core/book/PartyTools";
import { ManyEntriesButton } from "@/core/voucher/components/ManyEntriesButton";
import { useAccountBookEntries } from "@/core/year/hooks";

export default function AccountBookPage({ bookId }: { bookId: string }) {
  const { book, fy, loading } = useAccountBookEntries(bookId);

  if (loading) return <BookSkeleton />;
  if (!book || !fy) return <EmptyState title="Book not found">This book was deleted or is not part of this year.</EmptyState>;

  return (
    // Another book starts afresh: the whole year, nothing filtered or ticked.
    <BookPage key={book.id} book={book} fy={fy}>
      <AccountToolbar pushOnDelete account={book} />
      <PartyTools book={book} />
      <ManyEntriesButton book={book} />
      <BankMatchButton account={book} />
      <ImportTransactionsButton fixedBook={{ id: book.id, name: book.name, recordType: book.recordType, locked: book.locked }} />
    </BookPage>
  );
}
