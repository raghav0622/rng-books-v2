"use client";
import { BookSkeleton } from "@/components/Skeletons";
import { EmptyState } from "@/components/PageHeader";
import { bookDetails } from "@/core/book/BookDetails";
import { PartyTools } from "@/core/book/PartyTools";

import {
  BookPageHeader,
  LedgerToolbar,
  TransactionReport,
} from "@/core";
import { useLedgerBookEntries } from "@/core/year/hooks";
import { Container } from "@mui/material";

export default function LedgerBookPage({ bookId }: { bookId: string }) {
  const { book, fy, loading } = useLedgerBookEntries(bookId);

  if (loading) {
    return <BookSkeleton />;
  }
  if (!book || !fy) {
    return (
      <EmptyState title="Book not found">
        This book was deleted or is not part of this year.
      </EmptyState>
    );
  }

  return (
    <>
      <BookPageHeader kind="Ledger" name={book.name} balance={book.balance} details={bookDetails(book, fy.groups.find((g) => g.id === book.group)?.name)}>
        <LedgerToolbar pushOnDelete ledger={book} />
        <PartyTools book={book} />
      </BookPageHeader>
      <Container maxWidth="xl" sx={{ my: { xs: 1, md: 2 }, px: { xs: 1, sm: 2, md: 3 } }}>
        <TransactionReport fy={fy} book={book} />
      </Container>
    </>
  );
}