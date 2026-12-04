"use client";
import { useParams } from "next/navigation";

import {
  BookPageHeader,
  LedgerToolbar,
  TransactionReport,
  useFYWatch,
  useLedgerAPI,
} from "@/core";
import { Container } from "@mui/material";
// import { BookTransactionTable } from "../report-components";

export default function DashboardLedgerPage() {
  const { book_id } = useParams<{ book_id: string }>();
  const { getLedgerState } = useLedgerAPI();
  const fy = useFYWatch();
  const book = getLedgerState(book_id);
  if (!!book) {
    return (
      <>
        <BookPageHeader kind="Ledger" name={book.name} balance={book.balance}>
          <LedgerToolbar pushOnDelete ledger={book} />
        </BookPageHeader>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <TransactionReport fy={fy} book={book} />
        </Container>
      </>
    );
  }
  return null;
}
