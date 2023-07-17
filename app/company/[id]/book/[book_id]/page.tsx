"use client";

import { BookTransactionTable } from "@/components/book/BookTransactionTable";
import { useTransactionForm } from "@/components/transaction/TransactionForm";
import { useBookState } from "@/core";
import { currency } from "@/schema-utils";
import { AppBar, Chip, Container, Divider, Paper, Stack } from "@mui/material";
import { useParams } from "next/navigation";

export default function BookPage() {
  const { book_id } = useParams();
  const { getBook: get } = useBookState();
  const book = get(Number(book_id));

  // const toggleLock = useToggleBookLock();
  // const book = useBookDataStrict()(book_id);
  // const { content: updateModal, open: openUpdateModal } = useUpdateBookModal({
  //   book,
  // });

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

            {/* <Button
              onClick={async () => {
                await toggleLock(book);
              }}
            >
              Toggle Lock
            </Button> */}
            {/* <Button onClick={() => openUpdateModal()}>Update</Button>
            {updateModal} */}
          </Stack>
        </AppBar>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <Stack gap={2}>
            <Paper sx={{ p: 1 }}>{content}</Paper>
            {/* {addTransactionForm} */}
            <Divider flexItem />
            <BookTransactionTable book={book} />
          </Stack>
        </Container>
      </>
    );
  }
  return null;
}
