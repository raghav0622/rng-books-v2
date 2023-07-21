"use client";

import { useTransactionForm } from "@/core/api/transaction";
import { currency, logicalRender } from "@/schema-utils";
import {
  AppBar,
  Chip,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useBookState } from "../api/book/_api";
import {
  BookTransactionTable,
  useUpdateBookModal,
} from "../api/book/components";

import { ConfirmPasswordModal } from "@/core/api/auth";
import { Edit, Lock, LockOpen } from "@mui/icons-material";
import DeleteIcon from "@mui/icons-material/Delete";
import { IconButton } from "@mui/material";

import { useBookAPI } from "../api/book/_api";

export default function BookDashboardPage({ book_id }: { book_id: string }) {
  const { getBook } = useBookState();
  const book = getBook(book_id);
  const { removeBook, toggleBookLock } = useBookAPI();

  const { open, content: updateModalContent } = useUpdateBookModal(book);
  if (!!book) {
    const { content } = useTransactionForm(book_id);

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
            <Typography variant="h6" fontWeight={700} noWrap>
              {book.name}
            </Typography>
            <Typography variant="h6" fontWeight={300} noWrap>
              ({book.type === "Account" ? book.subCategory : "Ledger"})
            </Typography>
            <div style={{ flexGrow: 1 }} />
            <Chip
              color="primary"
              variant="outlined"
              label={"Balance - " + currency(book.balance, true)}
            />
            <IconButton
              color="info"
              size="medium"
              onClick={() => toggleBookLock(book.id)}
            >
              {book.locked ? (
                <Lock fontSize="inherit" />
              ) : (
                <LockOpen fontSize="inherit" />
              )}
            </IconButton>
            {!book.locked ? (
              <>
                {logicalRender(
                  !!!book.linkedAccount || book.name.startsWith("Depriciation"),
                  <>
                    <IconButton color="info" size="medium" onClick={open}>
                      <Edit fontSize="inherit" />
                    </IconButton>
                    {updateModalContent}
                  </>
                )}
                {logicalRender(
                  !!!book.linkedAccount,
                  <ConfirmPasswordModal
                    onSuccess={() => {
                      removeBook(book.id);
                    }}
                    push={"/company/" + book.companyFYId}
                  >
                    {(open) => (
                      <IconButton color="error" size="medium" onClick={open}>
                        <DeleteIcon fontSize="inherit" />
                      </IconButton>
                    )}
                  </ConfirmPasswordModal>
                )}
              </>
            ) : null}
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
