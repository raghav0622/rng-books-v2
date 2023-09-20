"use client";
import { useParams } from "next/navigation";

import {
  LedgerToolbar,
  TransactionReport,
  useFYWatch,
  useLedgerAPI,
} from "@/core";
import { AppBar, Container, Stack, Typography } from "@mui/material";
// import { BookTransactionTable } from "../report-components";

export default function DashboardLedgerPage() {
  const { book_id } = useParams<{ book_id: string }>();
  const { getLedgerState } = useLedgerAPI();
  const fy = useFYWatch();
  const book = getLedgerState(book_id);
  if (!!book) {
    return (
      <>
        <AppBar
          position="sticky"
          color="transparent"
          sx={{
            top: 112,
            background: "white",
            p: 2,
            boxShadow: 0,
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6" fontWeight={300} noWrap>
              Ledger for
            </Typography>
            <Typography variant="h6" fontWeight={700} noWrap>
              {book.name}
            </Typography>

            <LedgerToolbar pushOnDelete ledger={book} />
          </Stack>
        </AppBar>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <TransactionReport fy={fy} book={book} />
        </Container>
      </>
    );
  }
  return null;
}
