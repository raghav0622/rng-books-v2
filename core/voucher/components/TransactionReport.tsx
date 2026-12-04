"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import { ArrowDownward, ArrowUpward, Delete, Edit } from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  IconButton,
  Link as MuiLink,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  styled,
} from "@mui/material";
import Link from "next/link";
import dayjs from "dayjs";
import { Dictionary, groupBy, sortBy } from "lodash";
import React, { useEffect, useState } from "react";
import { AccountBook, useAccountAPI } from "../../account";
import { Company } from "../../company";
import { FY } from "../../fy";
import { LedgerBook, useLedgerAPI } from "../../ledger";
import { useVoucherAPI } from "../_api";
import { Book, useBookEntryAPI } from "../_book-api";
import { BookEntry, SimpleVoucher, SpecialVoucher } from "../_schema";
import {
  useUpdateSpecialTransactionModal,
  useUpdateTransactionModal,
} from "./UpdateSimpleVoucher";
import { MassEditTransactions } from "./MassEditTransactions";

type BasicTableProps = { book: Book; fy: FY & { company: Company } };
const useBookState = () => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const getBook = (
    id: string,
    type: "account-book" | "ledger-book" | "capital"
  ): AccountBook | LedgerBook | { locked?: boolean } => {
    if (type === "capital") {
      return { locked: false };
    }
    if (type === "account-book") {
      return getAccountState(id);
    }
    return getLedgerState(id);
  };

  return { getBook };
};
const MoveUpTransaction: React.FC<{
  book: Book;
  transaction: BookEntry;
}> = ({ book, transaction }) => {
  const { moveEntryUp: mutate } = useBookEntryAPI();
  const openTrans = transaction.serial === 1;
  const currentTransDate = fireDate(transaction.date);
  const prevTransDate =
    !openTrans && fireDate(book.transactions[transaction.serial - 2].date);
  const prevAndCurrentSame =
    prevTransDate && dayjs(currentTransDate).isSame(prevTransDate);
  const primaryLock = book.locked;

  if (primaryLock || openTrans || !prevAndCurrentSame) {
    return null;
  }
  return (
    <IconButton
      onClick={async () => {
        mutate(book, transaction);
      }}
      size="small"
    >
      <ArrowUpward />
    </IconButton>
  );
};

const MoveDownTransaction: React.FC<{
  book: Book;
  transaction: BookEntry;
}> = ({ book, transaction }) => {
  const { moveEntryDown: mutate } = useBookEntryAPI();
  const lastTransaction = transaction.serial === book.transactionCount;
  const currentTransDate = fireDate(transaction.date);
  const nextTransDate =
    !lastTransaction && fireDate(book.transactions[transaction.serial].date);
  const prevAndCurrentSame =
    nextTransDate && dayjs(currentTransDate).isSame(nextTransDate);
  const primaryLock = book.locked;

  if (primaryLock || lastTransaction || !prevAndCurrentSame) {
    return null;
  }
  return (
    <IconButton
      onClick={async () => {
        mutate(book, transaction);
      }}
      size="small"
    >
      <ArrowDownward />
    </IconButton>
  );
};

const DeleteTransactionBtn: React.FC<{
  transaction: BookEntry;
}> = ({ transaction }) => {
  const { getBook } = useBookState();

  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType).locked ||
    false;

  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook, transaction.secondaryBookType)?.locked
    : false;

  const { deleteVoucher } = useVoucherAPI();

  if (primaryLock || secondaryLock) {
    return null;
  }
  return (
    <IconButton
      size="small"
      onClick={async () => {
        deleteVoucher(transaction);
      }}
    >
      <Delete fontSize="inherit" />
    </IconButton>
  );
};

const UpdateSimpleVoucher: React.FC<{
  transaction: SimpleVoucher;
}> = ({ transaction }) => {
  const { getBook } = useBookState();
  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType).locked ||
    false;
  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook, transaction.secondaryBookType)?.locked
    : false;
  const { open, content } = useUpdateTransactionModal(transaction);

  if (primaryLock || secondaryLock) {
    return null;
  }

  return (
    <>
      <IconButton onClick={open} size="small">
        <Edit fontSize="inherit" />
      </IconButton>
      {content}
    </>
  );
};

const UpdateSpecialVoucher: React.FC<{
  transaction: SpecialVoucher;
}> = ({ transaction }) => {
  const { getBook } = useBookState();
  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType).locked ||
    false;
  const { open, content } = useUpdateSpecialTransactionModal(transaction);

  if (primaryLock) {
    return null;
  }

  return (
    <>
      <IconButton onClick={open} size="small">
        <Edit fontSize="inherit" />
      </IconButton>
      {content}
    </>
  );
};

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  "&:nth-of-type(even)": {
    backgroundColor: theme.palette.action.hover,
  },
}));

const TransactionDetail: React.FC<{
  viewer: Book;
  transaction: SimpleVoucher;
}> = ({ viewer, transaction }) => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const primaryBook =
    transaction.primaryBookType === "account-book"
      ? getAccountState(transaction.primaryBook)
      : getLedgerState(transaction.primaryBook);
  const secondaryBook =
    transaction.secondaryBookType === "account-book"
      ? getAccountState(transaction.secondaryBook)
      : getLedgerState(transaction.secondaryBook);

  const primaryType = primaryBook.recordType;
  const secondaryType = secondaryBook?.recordType;

  const transactionType = transaction.type;

  if (primaryType === "account-book" && secondaryType === "ledger-book") {
    if (viewer.id === primaryBook.id) {
      return transactionType === "DR" ? (
        <>
          Debit To <b>{secondaryBook.name}</b>
        </>
      ) : (
        <>
          Credit From <b>{secondaryBook.name}</b>
        </>
      );
    } else {
      return transactionType === "DR" ? (
        <>
          Debit From <b>{primaryBook.name}</b>
        </>
      ) : (
        <>
          Credit in <b>{primaryBook.name}</b>
        </>
      );
    }
  }

  if (
    (primaryType === "account-book" && secondaryType === "account-book") ||
    (primaryType === "ledger-book" && secondaryType === "ledger-book")
  ) {
    return transactionType === "DR" ? (
      <>
        Debit To <b>{secondaryBook.name}</b>
      </>
    ) : (
      <>
        Credit From <b>{secondaryBook.name}</b>
      </>
    );
  }
};
const useBookSummary = (transactions: BookEntry[]) => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const ledgerTransactionsGrouped = groupBy(
    transactions.filter(
      (i) =>
        i.transacionCategory === "simple" &&
        i.secondaryBookType === "ledger-book"
    ),
    "secondaryBook"
  );

  const accountTransactionsGrouped = groupBy(
    transactions.filter(
      (i) =>
        i.transacionCategory === "simple" &&
        i.secondaryBookType === "account-book"
    ),
    "secondaryBook"
  );

  const getBalance = (obj: Dictionary<BookEntry[]>) => {
    return Object.keys(obj).map((i) => {
      const debit = obj[i].reduce(
        (sum, elem) => (elem.type === "DR" ? sum + elem.amount : sum),
        0
      );
      const credit = obj[i].reduce(
        (sum, elem) => (elem.type === "CR" ? sum + elem.amount : sum),
        0
      );
      const book = getAccountState(i) || getLedgerState(i);
      return {
        name: book.name,
        balance: credit - debit,
        debit,
        credit,
        type: book.recordType,
        id: book.id,
        group: book.group,
      };
    });
  };

  return {
    accounts: sortBy(
      getBalance(accountTransactionsGrouped),
      "balance"
    ).reverse(),
    ledgers: sortBy(getBalance(ledgerTransactionsGrouped), "balance").reverse(),
  };
};

function BookSummaryTable({
  fyId,
  rows,
}: {
  fyId: string;
  rows: Array<{
    id: string;
    name: string;
    type: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
}) {
  const debit = rows.reduce((sum, row) => sum + row.debit, 0);
  const credit = rows.reduce((sum, row) => sum + row.credit, 0);
  const balance = credit - debit;

  return (
    <TableContainer
      component={Paper}
      variant="outlined"
      sx={{ borderRadius: 2, borderColor: "divider" }}
    >
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Summary</TableCell>
            <TableCell align="right">Debit</TableCell>
            <TableCell align="right">Credit</TableCell>
            <TableCell align="right">Balance</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => {
            const section = row.type === "account-book" ? "account" : "ledger";
            return (
              <TableRow key={row.id} hover>
                <TableCell>
                  <MuiLink
                    component={Link}
                    href={"/company/" + fyId + "/" + section + "/" + row.id}
                    underline="hover"
                    color="inherit"
                    fontWeight={600}
                  >
                    {row.name}
                  </MuiLink>
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: "error.main", fontWeight: 600 }}
                >
                  {row.debit ? currency(row.debit) : ""}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: "success.main", fontWeight: 600 }}
                >
                  {row.credit ? currency(row.credit) : ""}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{
                    fontWeight: 700,
                    color: row.balance >= 0 ? "success.main" : "error.main",
                  }}
                >
                  {currency(row.balance, true)}
                </TableCell>
              </TableRow>
            );
          })}
          <TableRow>
            <TableCell sx={{ fontWeight: 700 }}>Total</TableCell>
            <TableCell
              align="right"
              sx={{ color: "error.main", fontWeight: 700 }}
            >
              {debit ? currency(debit) : ""}
            </TableCell>
            <TableCell
              align="right"
              sx={{ color: "success.main", fontWeight: 700 }}
            >
              {credit ? currency(credit) : ""}
            </TableCell>
            <TableCell
              align="right"
              sx={{
                fontWeight: 700,
                color: balance >= 0 ? "success.main" : "error.main",
              }}
            >
              {currency(balance, true)}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export const TransactionReport: React.FC<BasicTableProps> = ({ fy, book }) => {
  const transactions = book.transactions;
  const summary = useBookSummary(transactions);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setNotice(null);
  }, [book.id]);
  const selected = transactions.filter((row) => selectedIds.includes(row.id));
  const allSelected =
    transactions.length > 0 && selected.length === transactions.length;

  const summaryRows = [...summary.accounts, ...summary.ledgers];
  const editsLocked = book.locked || !!fy.locked;

  return (
    <Stack gap={2}>
      {summaryRows.length > 0 ? (
        <BookSummaryTable fyId={fy.id} rows={summaryRows} />
      ) : null}

      {transactions.length === 0 ? (
        <Typography color="text.secondary">
          No entries in this book yet.
        </Typography>
      ) : null}
      {transactions.length > 0 && !editsLocked ? (
        <Paper
          variant="outlined"
          sx={{
            px: 1.5,
            py: 1.25,
            borderRadius: 2,
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            alignItems={{ sm: "center" }}
          >
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ flexGrow: 1 }}
            >
              {selected.length === 0
                ? "Mass edit: tick rows, then change date, amount, type, linked book, or note together."
                : selected.length + " transaction(s) selected for mass edit."}
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                disabled={transactions.length === 0 || allSelected}
                onClick={() =>
                  setSelectedIds(transactions.map((row) => row.id))
                }
              >
                Select all
              </Button>
              <MassEditTransactions
                book={book}
                selected={selected}
                onDone={(message) => {
                  setSelectedIds([]);
                  setNotice(message);
                }}
              />
            </Stack>
          </Stack>
        </Paper>
      ) : null}
      {notice ? (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{ borderRadius: 2, borderColor: "divider" }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              {editsLocked ? null : (
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={selected.length > 0 && !allSelected}
                    onChange={() =>
                      setSelectedIds(
                        allSelected ? [] : transactions.map((row) => row.id)
                      )
                    }
                  />
                </TableCell>
              )}
              <TableCell>#</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Particular</TableCell>
              <TableCell>Debit</TableCell>
              <TableCell>Credit</TableCell>
              <TableCell>Balance</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((row: BookEntry) => (
              <StyledTableRow key={row.id}>
                {editsLocked ? null : (
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(row.id)}
                      onChange={() =>
                        setSelectedIds((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id]
                        )
                      }
                    />
                  </TableCell>
                )}
                <TableCell component="td" scope="row">
                  {row.serial}
                </TableCell>
                <TableCell component="td" scope="row">
                  {fireDateString(row.date)}
                </TableCell>
                <TableCell component="td" scope="row">
                  {row.secondaryBook && (
                    <TransactionDetail viewer={book} transaction={row} />
                  )}
                  {row.particular && (
                    <>
                      {row.secondaryBook ? <br /> : null}
                      {row.particular}
                    </>
                  )}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  sx={{ color: "error.main", fontWeight: 600 }}
                >
                  {row.type === "DR" ? currency(row.amount) : ""}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  sx={{ color: "success.main", fontWeight: 600 }}
                >
                  {row.type === "CR" ? currency(row.amount) : ""}
                </TableCell>
                <TableCell component="td" scope="row" sx={{ fontWeight: 700 }}>
                  {currency(row.nextBalance, true)}
                </TableCell>
                <TableCell component="td" scope="row">
                  {editsLocked ? null : (
                    <>
                      {row.transacionCategory === "simple" ? (
                        <>
                          <UpdateSimpleVoucher transaction={row} />
                          <DeleteTransactionBtn transaction={row} />
                          <MoveDownTransaction book={book} transaction={row} />
                          <MoveUpTransaction book={book} transaction={row} />
                        </>
                      ) : (
                        <UpdateSpecialVoucher transaction={row} />
                      )}
                    </>
                  )}
                  {/* <MoveUpTransaction book={book} transaction={row} />
                <MoveDownTransaction book={book} transaction={row} />

                <DeleteTransactionBtn transaction={row} /> */}
                </TableCell>
              </StyledTableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
};
