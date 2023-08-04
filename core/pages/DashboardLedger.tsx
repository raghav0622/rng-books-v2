"use client";

import ShortcutIconButton from "@/components/ShortcutIconButton";
import { currency, fireDate, logicalRender } from "@/schema-utils";
import { Add, Close, Edit, Lock, LockOpen, Remove } from "@mui/icons-material";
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
import { useState } from "react";
import {
  LedgerBook,
  useBookAPI,
  useBookState,
  useFYWatch,
  useLedgerAPI,
  useTransactionOptionAPI,
} from "../api";
import {
  ConfirmPasswordModal,
  TransactionModal,
  useUpdateLedgerModal,
} from "../components";
import { BookTransactionTable } from "../report-components";

export default function DashboardLedgerPage({ book_id }: { book_id: string }) {
  const { id } = useFYWatch();
  const { getBook } = useBookState();
  const { removeLedger } = useLedgerAPI();
  const book = getBook(book_id) as LedgerBook;
  const { toggleBookLock, closeBook, reopenBook } = useBookAPI();

  const { open, content: updateModalContent } = useUpdateLedgerModal(book);

  const secondaryBookOptions = useTransactionOptionAPI()(book);

  const [lastDate, setLastDate] = useState<Date | undefined>(() => {
    return book.transactionCount > 0
      ? fireDate(book.transactions[book.transactionCount - 1].date)
      : fireDate(book.openDate);
  });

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
              !!!book.open,
              <Button size="small" onClick={() => reopenBook(book)}>
                Reopen Book
              </Button>
            )}
            {logicalRender(
              !!book.open,
              <>
                <TransactionModal
                  type="DR"
                  book={book}
                  lastDate={lastDate}
                  options={secondaryBookOptions}
                  setLastDate={setLastDate}
                >
                  {(open) => (
                    <ShortcutIconButton
                      title="Add Debit Transaction"
                      color="info"
                      size="medium"
                      shortcut={"shift + d"}
                      onClick={() => open()}
                    >
                      <Remove />
                    </ShortcutIconButton>
                  )}
                </TransactionModal>

                {logicalRender(
                  !!!book.name.startsWith("Depriciation"),
                  <TransactionModal
                    type="CR"
                    book={book}
                    lastDate={lastDate}
                    options={secondaryBookOptions}
                    setLastDate={setLastDate}
                  >
                    {(open) => (
                      <ShortcutIconButton
                        title="Add Credit Transaction"
                        color="info"
                        size="medium"
                        shortcut={"SHIFT + c"}
                        onClick={() => open()}
                      >
                        <Add />
                      </ShortcutIconButton>
                    )}
                  </TransactionModal>
                )}
                {logicalRender(
                  book.open && book.balance === 0,
                  <ShortcutIconButton
                    title="Close Ledger"
                    color="info"
                    size="medium"
                    shortcut={"shift + >"}
                    onClick={() => closeBook(book)}
                  >
                    <Close />
                  </ShortcutIconButton>
                )}
                <ShortcutIconButton
                  title="Lock Ledger"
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
              </>
            )}

            {!book.locked ? (
              <>
                {logicalRender(
                  !!!book.linkedAccount,
                  <>
                    <ShortcutIconButton
                      title="Edit Ledger"
                      color="info"
                      size="medium"
                      shortcut={"SHIFT+E"}
                      onClick={open}
                    >
                      <Edit fontSize="inherit" />
                    </ShortcutIconButton>
                    {updateModalContent}
                  </>
                )}
                <ConfirmPasswordModal
                  onSuccess={() => {
                    removeLedger(book);
                  }}
                  push={"/company/" + id}
                >
                  {(open) => (
                    <ShortcutIconButton
                      title="Delete Ledger"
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
