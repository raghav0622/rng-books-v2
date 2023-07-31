import { fireDateString, logicalRender } from "@/schema-utils";
import { Text, View } from "@react-pdf/renderer";
import React from "react";
import { Book, BookTransaction, FY } from "../api";

import { StyleSheet } from "@react-pdf/renderer";
import { currency } from "./_common";

// Create styles
const styles = StyleSheet.create({
  entry: {},
  bookentryTitle: {
    flexGrow: 1,
    fontWeight: 900,
  },
  bookentryValue: { textAlign: "right" },
});

const getBookData = (id: string, fy: FY) => {
  const book = fy.books.filter((i) => i.id === id);
  if (book.length > 0) {
    return book[0] as Book;
  }
  return undefined;
};

const TransactionDetail: React.FC<{
  viewer: Book;
  transaction: BookTransaction;
  fy: FY;
}> = ({ fy, viewer, transaction }) => {
  if (!!!transaction.secondaryBook) return null;

  const primaryBook = getBookData(transaction.primaryBook, fy);
  const secondaryBook = getBookData(transaction.secondaryBook, fy);
  let result: React.ReactNode = null;
  if (!!primaryBook && !!secondaryBook) {
    const primaryType = primaryBook.type;
    const secondaryType = secondaryBook?.type;
    const transactionType = transaction.type;

    if (primaryType === "Account" && secondaryType === "Ledger") {
      if (viewer.id === primaryBook.id) {
        result =
          transactionType === "DR" ? (
            <>Debit To {secondaryBook.name}</>
          ) : (
            <>Credit From {secondaryBook.name}</>
          );
      } else {
        result =
          transactionType === "DR" ? (
            <>Debit From {primaryBook.name}</>
          ) : (
            <>Credit in {primaryBook.name}</>
          );
      }
    }

    if (
      (primaryType === "Account" && secondaryType === "Account") ||
      (primaryType === "Ledger" && secondaryType === "Ledger")
    ) {
      result =
        transactionType === "DR" ? (
          <>Debit To {secondaryBook.name}</>
        ) : (
          <>Credit From {secondaryBook.name}</>
        );
    }

    return (
      <Text style={{ display: "flex", flexDirection: "row", flexWrap: "wrap" }}>
        {result}
      </Text>
    );
  } else {
    return null;
  }
};

const TransactionView: React.FC<{
  viewer: Book;
  transaction: BookTransaction;
  fy: FY;
}> = ({ transaction, viewer, fy }) => {
  return (
    <View
      style={{
        display: "flex",
        flexDirection: "row",
        gap: 2,
        padding: 2,
        alignContent: "flex-start",
        flex: "1 1 auto",
      }}
    >
      <Text
        style={{
          flex: "0 0 30px",
          textAlign: "center",
        }}
      >
        {transaction.order}
      </Text>
      <Text
        style={{
          flex: "0 0 60px",
          textAlign: "center",
        }}
      >
        {fireDateString(transaction.date)}
      </Text>
      <View
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 1,
          flex: "0 0 215px",
        }}
      >
        <TransactionDetail viewer={viewer} fy={fy} transaction={transaction} />
        {transaction.particular && (
          <Text
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
            }}
          >
            {transaction.particular}
          </Text>
        )}
      </View>
      <Text
        style={{
          flex: "0 0 100px",
          textAlign: "right",
        }}
      >
        {currency(transaction.amount)} {transaction.type}
      </Text>
      <Text
        style={{
          flex: "0 0 100px",
          textAlign: "right",
        }}
      >
        {currency(transaction.nextBalance, true)}
      </Text>
    </View>
  );
};

const TitleOrDescription: React.FC<{
  title?: string;
  description?: string;
}> = ({ title, description }) => {
  return (
    <>
      {logicalRender(
        !!title,
        <Text
          style={{
            textAlign: "center",
          }}
        >
          {title}
        </Text>
      )}
      {logicalRender(
        !!description,
        <Text
          style={{
            textAlign: "center",
          }}
        >
          {description}
        </Text>
      )}
    </>
  );
};

export const PDFBookTable: React.FC<{
  id: string;
  book: Book;
  title: string;
  description: string;
  fy: FY;
}> = ({ id, book, title, description, fy }) => {
  return (
    <>
      <TitleOrDescription title={title} />
      <TitleOrDescription description={description} />
      {book.transactions.map((transaction) => {
        return (
          <TransactionView
            fy={fy}
            viewer={book}
            transaction={transaction}
            key={transaction.id + book.id + id}
          />
        );
      })}
    </>
  );
};
