"use client";

import { useTransactionForm } from "@/core/transaction";
import { currency } from "@/schema-utils";
import { AppBar, Chip, Container, Divider, Paper, Stack } from "@mui/material";
import { useBookState } from "../_api";
import { BookTransactionTable } from "../components";

export default function BookDashboardPage({ book_id }: { book_id: string }) {
  const { getBook } = useBookState();
  const book = getBook(Number(book_id));

  if (book) {
    const { content } = useTransactionForm(Number(book_id));

    return (
      <>
        <AppBar position="relative" color="default" sx={{ p: 2, boxShadow: 0 }}>
          <Stack direction="row" spacing={1}>
            <Chip color="primary" label={book.name} />
            <Chip
              color="secondary"
              label={"Balance - " + currency(book.balance, true)}
            />
            <Chip
              color="info"
              label={book.transactionCount.toString() + " transactions"}
            />
            <Chip color="primary" label={"Locked - " + book.locked} />

            {/* <Button onClick={() => openUpdateModal()}>Update</Button>
            {updateModal} */}
          </Stack>
        </AppBar>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <Stack gap={2}>
            <Paper sx={{ p: 1 }}>{content}</Paper>
            {/* {addTransactionForm} */}
            <Divider flexItem />
            <BookTransactionTable book={book.id} />
          </Stack>
        </Container>
      </>
    );
  }
  return null;
}
