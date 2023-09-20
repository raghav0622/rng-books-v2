"use client";
import { useParams } from "next/navigation";

import { TransactionReport, useFYWatch, useLedgerAPI } from "@/core";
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
          position="relative"
          color="transparent"
          sx={{
            p: 1,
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
            {/* {book.recordType === "account-book" ? (
              <AccountToolbar page shortcut account={book} />
            ) : null} */}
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
