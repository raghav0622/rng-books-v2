"use client";
import { BookSkeleton } from "@/components/Skeletons";
import { EmptyState } from "@/components/PageHeader";
import {
  AccountToolbar,
  BookPageHeader,
  ImportTransactionsButton,
  TransactionReport,
} from "@/core";
import { useAccountBookEntries } from "@/core/year/hooks";
import { BankMatchButton } from "@/core/bank/BankMatchButton";
import { PartyTools } from "@/core/book/PartyTools";
import { Container } from "@mui/material";
import { bookDetails } from "@/core/book/BookDetails";

export default function AccountBookPage({ bookId }: { bookId: string }) {
  const { book, fy, loading } = useAccountBookEntries(bookId);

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
      <BookPageHeader kind="Account" name={book.name} balance={book.balance} details={bookDetails(book, fy.groups.find((g) => g.id === book.group)?.name)}>
        <AccountToolbar pushOnDelete account={book} />
        <PartyTools book={book} />
        <BankMatchButton account={book} />
        <ImportTransactionsButton
          fixedBook={{
            id: book.id,
            name: book.name,
            recordType: book.recordType,
            locked: book.locked,
          }}
        />
      </BookPageHeader>
      <Container maxWidth="xl" sx={{ my: { xs: 1, md: 2 }, px: { xs: 1, sm: 2, md: 3 } }}>
        <TransactionReport fy={fy} book={book} />
      </Container>
    </>
  );
}