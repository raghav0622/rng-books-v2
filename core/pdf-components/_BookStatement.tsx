import { fireDateString, logicalRender } from "@/schema-utils";
import { Text, View } from "@react-pdf/renderer";
import React from "react";
import { Book, BookTransaction } from "../api";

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

const TransactionDetail: React.FC<{
  viewer: Book;
  primaryBook: Book;
  secondaryBook: Book;
  transaction: BookTransaction;
}> = ({ viewer, primaryBook, transaction, secondaryBook }) => {
  let result: React.ReactNode = null;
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
};

const TransactionView: React.FC<{
  viewer: Book;
  transaction: BookTransaction;
  getBookData: (id: string) => Book;
}> = ({ transaction, viewer, getBookData }) => {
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
        {!!transaction.primaryBook && !!transaction.secondaryBook ? (
          <TransactionDetail
            viewer={viewer}
            transaction={transaction}
            secondaryBook={getBookData(transaction.secondaryBook)}
            primaryBook={getBookData(transaction.primaryBook)}
          />
        ) : null}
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

export const PDFBookStatement: React.FC<{
  book: Book;
  title: string;
  description: string;
  getBookData: (id: string) => Book;
}> = ({ book, title, description, getBookData }) => {
  return (
    <View
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        border: "1px solid #000",
        padding: 4,
      }}
      wrap={book.transactionCount > 20 ? true : false}
      break={book.transactionCount > 20 ? true : false}
    >
      <TitleOrDescription title={title} />
      <TitleOrDescription description={description} />
      {book.transactions.map((transaction) => {
        return (
          <TransactionView
            getBookData={getBookData}
            viewer={book}
            transaction={transaction}
            key={transaction.id + book.id + "tareafasdas"}
          />
        );
      })}
    </View>
  );
};
