"use client";

import { currency, logicalRender } from "@/schema-utils";
import { Edit, Lock, LockOpen } from "@mui/icons-material";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  AppBar,
  Chip,
  Container,
  Divider,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  LedgerBook,
  useBookAPI,
  useBookState,
  useFYState,
  useLedgerAPI,
} from "../api";
import {
  BookTransactionTable,
  ConfirmPasswordModal,
  useCreditTransactionModal,
  useUpdateLedgerModal,
} from "../components";

export default function DashboardLedgerPage({ book_id }: { book_id: string }) {
  const { removeLedger } = useLedgerAPI();
  const { getBook } = useBookState();
  const book = getBook(book_id) as LedgerBook;
  const { toggleBookLock } = useBookAPI();
  const { id: fyId } = useFYState();
  const { open, content: updateModalContent } = useUpdateLedgerModal(book);

  if (!!book) {
    const { content } = useCreditTransactionModal(book_id);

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
              Ledger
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
            {!book.locked
              ? logicalRender(
                  !!!book.linkedAccount,
                  <>
                    <IconButton color="info" size="medium" onClick={open}>
                      <Edit fontSize="inherit" />
                    </IconButton>
                    {updateModalContent}
                    <ConfirmPasswordModal
                      onSuccess={() => {
                        removeLedger(book);
                      }}
                      push={"/company/" + fyId}
                    >
                      {(open) => (
                        <IconButton color="error" size="medium" onClick={open}>
                          <DeleteIcon fontSize="inherit" />
                        </IconButton>
                      )}
                    </ConfirmPasswordModal>
                  </>
                )
              : null}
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
