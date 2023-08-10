"use client";

import { AppBar, Container, Stack, Typography } from "@mui/material";
import {
  AccountToolbar,
  TransactionReport,
  useAccountAPI,
  useFYWatch,
  useLedgerAPI,
} from "../api";
// import { BookTransactionTable } from "../report-components";

export default function DashboardBookPage({
  book_id,
  type,
}: {
  book_id: string;
  type: "Account" | "Ledger";
}) {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();
  const fy = useFYWatch();
  const book =
    type === "Account" ? getAccountState(book_id) : getLedgerState(book_id);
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
              {book.recordType === "account-book"
                ? "Account of:"
                : "Ledger for"}
            </Typography>
            <Typography variant="h6" fontWeight={700} noWrap>
              {book.name}
            </Typography>
            {book.recordType === "account-book" ? (
              <AccountToolbar page shortcut account={book} />
            ) : null}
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
