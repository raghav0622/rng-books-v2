"use client";
import {
  AccountToolbar,
  BookPageHeader,
  TransactionReport,
  useAccountAPI,
  useFYWatch,
} from "@/core";
import { Container } from "@mui/material";
import { useParams } from "next/navigation";

export default function DashboardBookPage() {
  const { book_id } = useParams<{ book_id: string }>();
  const { getAccountState } = useAccountAPI();
  const fy = useFYWatch();
  const book = getAccountState(book_id);
  if (!!book) {
    return (
      <>
        <BookPageHeader kind="Account" name={book.name} balance={book.balance}>
          <AccountToolbar pushOnDelete shortcut account={book} />
        </BookPageHeader>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <TransactionReport fy={fy} book={book} />
        </Container>
      </>
    );
  }
  return null;
}
