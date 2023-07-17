"use client";

import { currency, fireDateString } from "@/schema-utils";
import {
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
import { useBookState } from "../_api";
import { Book, BookTransaction } from "../_schema";

type BasicTableProps = { book: Book };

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

// const DeleteTransactionBtn: React.FC<{
//   book: Book;
//   transaction: BookEntry;
// }> = ({ book, transaction }) => {
//   const deletTrans = useDeleteTransaction();
//   const openTrans = transaction.secondaryBook === "" && transaction.order === 1;
//   const primaryLock = useBookData()(transaction.primaryBook)?.locked || false;
//   const secondaryLock =
//     useBookData()(transaction.secondaryBook || "")?.locked || false;

//   if (primaryLock || secondaryLock || openTrans) {
//     return null;
//   }
//   return (
//     <Button
//       onClick={async () => {
//         await deletTrans(transaction);
//       }}
//     >
//       Delete
//     </Button>
//   );
// };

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

  if (!transaction.secondaryBook) return null;

  const primaryBook = getBookData(transaction.primaryBook);
  const secondaryBook = getBookData(transaction.secondaryBook);

  const primaryType = primaryBook.type;
  const secondaryType = secondaryBook.type;

  const transactionType = transaction.type;

  if (primaryType === "Account" && secondaryType === "Ledger") {
    if (viewer.id === primaryBook.id) {
      return transactionType === "DR"
        ? "Debit To " + secondaryBook.name
        : "Credit From " + secondaryBook.name;
    } else {
      return transactionType === "DR"
        ? "Debit From " + primaryBook.name
        : "Credit in " + primaryBook.name;
    }
  }

  if (
    (primaryType === "Account" && secondaryType === "Account") ||
    (primaryType === "Ledger" && secondaryType === "Ledger")
  ) {
    return transactionType === "DR"
      ? "Debit To " + secondaryBook.name
      : "Credit From " + secondaryBook.name;
  }
};
// const UpdateTransactionButton: React.FC<{ entry: BookEntry }> = ({ entry }) => {
//   const { content, open } = useUpdateTransactionForm({ entry });

//   return (
//     <>
//       {content}
//       <Button onClick={open}>Edit</Button>
//     </>
//   );
// };
export const BookTransactionTable: React.FC<BasicTableProps> = ({ book }) => {
  const { transactions } = book;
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
          {transactions.map((row) => (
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
                <MoveDownTransaction book={book} transaction={row} />
                <DeleteTransactionBtn book={book} transaction={row} /> */}
              </TableCell>
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};
