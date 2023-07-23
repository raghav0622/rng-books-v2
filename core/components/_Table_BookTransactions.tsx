"use client";

import { currency, fireDateString } from "@/schema-utils";
import { Delete, Edit } from "@mui/icons-material";
import {
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  styled,
} from "@mui/material";
import React from "react";
import { Book, BookTransaction, useBookState } from "../api";
import { useBookTransactionAPI } from "../api/book/transaction";
import { useUpdateTransactionModal } from "./_Modal_BookTransaction_Update";

type BasicTableProps = { book: string };

// const MoveUpTransaction: React.FC<{ book: Book; transaction: BookEntry }> = ({
//   book,
//   transaction,
// }) => {
//   const mutate = useEntryMoveUp();
//   const openTrans = transaction.order === 1;
//   const currentTransDate = fireDate(transaction.date);
//   const prevTransDate =
//     !openTrans && fireDate(book.transactions[transaction.order - 2].date);
//   const prevAndCurrentSame =
//     prevTransDate && dayjs(currentTransDate).isSame(prevTransDate);
//   const primaryLock = book.locked;

//   if (primaryLock || openTrans || !prevAndCurrentSame) {
//     return null;
//   }
//   return (
//     <Button
//       onClick={async () => {
//         await mutate(book, transaction);
//       }}
//     >
//       Move Up
//     </Button>
//   );
// };

// const MoveDownTransaction: React.FC<{ book: Book; transaction: BookEntry }> = ({
//   book,
//   transaction,
// }) => {
//   const mutate = useEntryMoveDown();
//   const lastTransaction = transaction.order === book.transactionCount;
//   const currentTransDate = fireDate(transaction.date);
//   const nextTransDate =
//     !lastTransaction && fireDate(book.transactions[transaction.order].date);
//   const prevAndCurrentSame =
//     nextTransDate && dayjs(currentTransDate).isSame(nextTransDate);
//   const primaryLock = book.locked;

//   if (primaryLock || lastTransaction || !prevAndCurrentSame) {
//     return null;
//   }
//   return (
//     <Button
//       onClick={async () => {
//         await mutate(book, transaction);
//       }}
//     >
//       Move Down
//     </Button>
//   );
// };

const DeleteTransactionBtn: React.FC<{
  transaction: BookTransaction;
}> = ({ transaction }) => {
  const { getBook } = useBookState();
  const primaryLock = getBook(transaction.primaryBook).locked || false;
  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook)?.locked
    : false;
  const { deleteTransaction } = useBookTransactionAPI();

  if (primaryLock || secondaryLock) {
    return null;
  }
  return (
    <IconButton
      onClick={async () => {
        deleteTransaction(transaction);
      }}
    >
      <Delete fontSize="inherit" />
    </IconButton>
  );
};

const UpdateTransaction: React.FC<{
  transaction: BookTransaction;
}> = ({ transaction }) => {
  const { getBook } = useBookState();

  const primaryLock = getBook(transaction.primaryBook).locked || false;
  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook)?.locked
    : false;
  const { open, content } = useUpdateTransactionModal(transaction);
  if (primaryLock || secondaryLock) {
    return null;
  }
  return (
    <>
      <IconButton onClick={open}>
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
  transaction: BookTransaction;
}> = ({ viewer, transaction }) => {
  const { getBook: getBookData } = useBookState();

  if (!!!transaction.secondaryBook) return null;

  const primaryBook = getBookData(transaction.primaryBook);
  const secondaryBook = getBookData(transaction.secondaryBook);

  const primaryType = primaryBook.type;
  const secondaryType = secondaryBook?.type;

  const transactionType = transaction.type;

  if (primaryType === "Account" && secondaryType === "Ledger") {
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
    (primaryType === "Account" && secondaryType === "Account") ||
    (primaryType === "Ledger" && secondaryType === "Ledger")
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

export const BookTransactionTable: React.FC<BasicTableProps> = ({
  book: id,
}) => {
  const { getBook } = useBookState();
  const book = getBook(id);

  if (!book) return null;

  return (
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
          {book.transactions.map((row) => (
            <StyledTableRow key={row.id}>
              <TableCell component="td" scope="row">
                {row.order}
              </TableCell>
              <TableCell component="td" scope="row">
                {fireDateString(row.date)}
              </TableCell>
              <TableCell component="td" scope="row">
                <TransactionDetail viewer={book} transaction={row} />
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
                {/* <UpdateTransactionButton entry={row} />
                <MoveUpTransaction book={book} transaction={row} />
                <MoveDownTransaction book={book} transaction={row} />*/}
                <UpdateTransaction transaction={row} />
                {row.order !== 1 ? (
                  <DeleteTransactionBtn transaction={row} />
                ) : null}
              </TableCell>
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};
