"use client";
import {
  AccountToolbar,
  TransactionReport,
  useAccountAPI,
  useFYWatch,
} from "@/core";
import { AppBar, Container, Stack, Typography } from "@mui/material";
import { useParams } from "next/navigation";

export default function DashboardBookPage() {
  const { book_id } = useParams<{ book_id: string }>();
  const { getAccountState } = useAccountAPI();
  const fy = useFYWatch();
  const book = getAccountState(book_id);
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
              Account of:
            </Typography>
            <Typography variant="h6" fontWeight={700} noWrap>
              {book.name}
            </Typography>
            <AccountToolbar pushOnDelete shortcut account={book} />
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
