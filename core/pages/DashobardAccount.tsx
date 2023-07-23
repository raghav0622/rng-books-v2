"use client";

import ShortcutIconButton from "@/components/ShortcutIconButton";
import { currency, logicalRender } from "@/schema-utils";
import { Add, Edit, Lock, LockOpen, Remove } from "@mui/icons-material";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  AppBar,
  Button,
  Chip,
  Container,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import {
  AccountBook,
  useAccountAPI,
  useBookAPI,
  useBookState,
  useFYState,
  useLedgerAPI,
} from "../api";
import {
  BookTransactionTable,
  ConfirmPasswordModal,
  useCreditTransactionModal,
  useUpdateAccountModal,
} from "../components";
import { useDebitTransactionModal } from "../components/_Modal_Transaction_Debit";

export default function DashboardAccountPage({ book_id }: { book_id: string }) {
  const { id } = useFYState();
  const { getBook } = useBookState();
  const { removeAccount } = useAccountAPI();
  const book = getBook(book_id) as AccountBook;
  const { toggleBookLock } = useBookAPI();
  const { createInterestLedger } = useLedgerAPI();

  const { open, content: updateModalContent } = useUpdateAccountModal(book);

  if (!!book) {
    const { open: openCreditTranasction, content: creditTransModal } =
      useCreditTransactionModal(book_id);
    const { open: openDebitTransaction, content: debitTransModal } =
      useDebitTransactionModal(book_id);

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
              {book.subCategory}
            </Typography>
            <div style={{ flexGrow: 1 }} />
            <Chip
              color="primary"
              variant="outlined"
              label={"Balance - " + currency(book.balance, true)}
            />
            {logicalRender(
              book.subCategory !== "Cash" &&
                book.subCategory !== "Fixed Asset" &&
                !!!book.linkedIntLedger,
              <Button onClick={() => createInterestLedger(book)}>
                Add Interest Ledger
              </Button>
            )}
            <ShortcutIconButton
              title="Add Devit Transaction"
              color="info"
              size="medium"
              shortcut={"shift + d"}
              onClick={() => openDebitTransaction()}
            >
              <Remove />
            </ShortcutIconButton>
            <ShortcutIconButton
              title="Add Credit Transaction"
              color="info"
              size="medium"
              shortcut={"SHIFT + c"}
              onClick={() => openCreditTranasction()}
            >
              <Add />
            </ShortcutIconButton>
            {debitTransModal}
            {creditTransModal}
            <ShortcutIconButton
              title="Lock Account"
              color="info"
              size="medium"
              shortcut={"SHIFT+L"}
              onClick={() => toggleBookLock(book.id)}
            >
              {book.locked ? (
                <Lock fontSize="inherit" />
              ) : (
                <LockOpen fontSize="inherit" />
              )}
            </ShortcutIconButton>
            {!book.locked ? (
              <>
                <ShortcutIconButton
                  title="Edit Account"
                  color="info"
                  size="medium"
                  shortcut={"SHIFT+E"}
                  onClick={open}
                >
                  <Edit fontSize="inherit" />
                </ShortcutIconButton>
                {updateModalContent}
                <ConfirmPasswordModal
                  onSuccess={() => {
                    removeAccount(book);
                  }}
                  push={"/company/" + id}
                >
                  {(open) => (
                    <ShortcutIconButton
                      title="Delete Account"
                      shortcut={"SHIFT+DELETE"}
                      color="error"
                      size="medium"
                      onClick={open}
                    >
                      <DeleteIcon fontSize="inherit" />
                    </ShortcutIconButton>
                  )}
                </ConfirmPasswordModal>
              </>
            ) : null}
          </Stack>
        </AppBar>
        <Container maxWidth="xl" sx={{ my: 2 }}>
          <Stack gap={2}>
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
