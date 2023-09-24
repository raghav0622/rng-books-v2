"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import { ArrowDownward, ArrowUpward, Delete, Edit } from "@mui/icons-material";
import {
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  styled,
} from "@mui/material";
import dayjs from "dayjs";
import { Dictionary, groupBy, sortBy } from "lodash";
import React from "react";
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
import { WatchBook } from "./WatchBook";

type BasicTableProps = { book: Book; fy: FY & { company: Company } };
const useBookState = () => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const getBook = (
    id: string,
    type: "account-book" | "ledger-book"
  ): AccountBook | LedgerBook => {
    if (type === "account-book") {
      return getAccountState(id);
    } else {
      return getLedgerState(id);
    }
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
    backgroundColor: "rgba(0,0,0,0.1)",
  },
  // hide last border
  "&:last-child td, &:last-child th": {
    border: 0,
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
      const balance = obj[i].reduce((partialSum, elem) => {
        return elem.type === "CR"
          ? partialSum + elem.amount
          : partialSum - elem.amount;
      }, 0);
      const book = getAccountState(i) || getLedgerState(i);
      return {
        name: book.name,
        balance: balance,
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

export const TransactionReport: React.FC<BasicTableProps> = ({ fy, book }) => {
  const transactions = book.transactions;
  const summary = useBookSummary(transactions);
  return (
    <Stack gap={2}>
      <Stack gap={2} direction={"row"} flexWrap={"wrap"}>
        {summary.accounts.map((w) => (
          <WatchBook {...w} key={w.id + "summary" + book.id} />
        ))}
      </Stack>
      <Stack gap={2} direction={"row"} flexWrap={"wrap"}>
        {summary.ledgers.map((w) => (
          <WatchBook {...w} key={w.id + "summary" + book.id} />
        ))}
      </Stack>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Particular</TableCell>
              <TableCell>DR</TableCell>
              <TableCell>CR</TableCell>
              <TableCell>Balance</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((row: BookEntry) => (
              <StyledTableRow key={row.id}>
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
                <TableCell component="td" scope="row">
                  {row.type === "DR" ? currency(row.amount) : ""}
                </TableCell>
                <TableCell component="td" scope="row">
                  {row.type === "CR" ? currency(row.amount) : ""}
                </TableCell>
                <TableCell component="td" scope="row">
                  {currency(row.nextBalance, true)}
                </TableCell>
                <TableCell component="td" scope="row">
                  {row.transacionCategory === "simple" &&
                  book.recordType === "account-book" ? (
                    <>
                      <UpdateSimpleVoucher transaction={row} />
                      <DeleteTransactionBtn transaction={row} />
                      <MoveDownTransaction book={book} transaction={row} />
                      <MoveUpTransaction book={book} transaction={row} />
                    </>
                  ) : null}
                  {row.transacionCategory !== "simple" ? (
                    <>
                      <UpdateSpecialVoucher transaction={row} />
                    </>
                  ) : null}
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
