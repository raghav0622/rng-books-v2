import { Font, Text, View } from "@react-pdf/renderer";
import React from "react";
import { fireDateString, logicalRender } from "@/schema-utils";
import { Dictionary, groupBy, sortBy } from "lodash";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Group } from "../group/_schema";
import { Book, BookEntry } from "../voucher/_schema";
import { PDFStackView, currencyPDF } from "./Common";
import { PdfDestTitle } from "./PdfDestTitle";

const origin =
  typeof self !== "undefined" && "location" in self && self.location?.origin
    ? self.location.origin
    : "";

Font.register({
  family: "Roboto",
  fonts: [
    {
      src: `${origin}/font-Roboto/Roboto-Medium.ttf`,
      fontWeight: "normal",
    },
    {
      src: `${origin}/font-Roboto/Roboto-Black.ttf`,
      fontWeight: "bold",
    },
  ],
});

const TransactionDetail: React.FC<{
  viewer: Book;
  primaryBook: Book;
  secondaryBook: Book;
  transaction: BookEntry;
}> = ({ viewer, primaryBook, transaction, secondaryBook }) => {
  let result: React.ReactNode = null;
  const primaryType = primaryBook.recordType;
  const secondaryType = secondaryBook.recordType;
  const transactionType = transaction.type;
  if (viewer.recordType === "account-book") {
    if (primaryType === "account-book" && secondaryType === "ledger-book") {
      if (viewer.id === primaryBook.id) {
        result = transactionType === "DR" ? <>Debit for</> : <>Credit for</>;
      }
    }

    if (
      (primaryType === "account-book" && secondaryType === "account-book") ||
      (primaryType === "ledger-book" && secondaryType === "ledger-book")
    ) {
      result = transactionType === "DR" ? <>Transfer To</> : <>Transfer from</>;
    }

    return (
      <View
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          color: transaction.type === "CR" ? "darkgreen" : "red",
        }}
      >
        <Text>{result}</Text>
        <Text style={{ fontWeight: "bold" }}>&nbsp;{secondaryBook.name}</Text>
      </View>
    );
  }

  if (viewer.recordType === "ledger-book") {
    result = transactionType === "DR" ? <>Debit from</> : <>Credit in</>;

    return (
      <View
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          color: transaction.type === "CR" ? "darkgreen" : "red",
        }}
      >
        <Text>{result}</Text>
        <Text style={{ fontWeight: "bold" }}>&nbsp;{primaryBook.name}</Text>
      </View>
    );
  }
};

const TransactionHeader: React.FC = () => {
  return (
    <PDFStackView
      wrap={false}
      p={0}
      g={0}
      style={{
        borderBottom: "1px solid #000",
      }}
    >
      <Text
        style={{
          flex: "0 0 30px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
        }}
      >
        #
      </Text>
      <Text
        style={{
          flex: "0 0 60px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
        }}
      >
        Date{" "}
      </Text>
      <Text
        style={{
          flex: "0 0 200px",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
          textAlign: "center",
        }}
      >
        Description
      </Text>
      <Text
        style={{
          flex: "0 0 80px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(168, 50, 68,0.1)",
        }}
      >
        DR
      </Text>
      <Text
        style={{
          flex: "0 0 80px",
          textAlign: "center",
          backgroundColor: "rgba(50, 168, 82,0.1)",
          padding: 5,
        }}
      >
        CR
      </Text>
      <Text
        style={{
          flex: "0 0 100px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.1)",
        }}
      >
        Balance
      </Text>
    </PDFStackView>
  );
};

const TransactionView: React.FC<{
  viewer: Book;
  transaction: BookEntry;
  getBookData: (id: string) => Book;
}> = ({ transaction, viewer, getBookData }) => {
  return (
    <PDFStackView
      wrap={false}
      p={0}
      g={0}
      style={{
        backgroundColor:
          transaction.serial % 2 === 0
            ? "rgba(0,0,0,0.075)"
            : "rgba(255,255,255)",
        alignContent: "flex-start",
      }}
    >
      <Text
        style={{
          flex: "0 0 30px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
        }}
      >
        {transaction.serial}
      </Text>
      <Text
        style={{
          flex: "0 0 60px",
          textAlign: "center",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
        }}
      >
        {fireDateString(transaction.date)}
      </Text>
      <View
        style={{
          flex: "0 0 200px",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.05)",
        }}
      >
        <PDFStackView direction="column" g={2} p={0}>
          {!!transaction.primaryBook && !!transaction.secondaryBook ? (
            <TransactionDetail
              viewer={viewer}
              transaction={transaction}
              secondaryBook={getBookData(transaction.secondaryBook)}
              primaryBook={getBookData(transaction.primaryBook)}
            />
          ) : null}

          {logicalRender(
            !!transaction.particular,
            <Text
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                fontWeight: "bold",
              }}
            >
              {transaction.particular}
            </Text>
          )}
        </PDFStackView>
      </View>
      <Text
        style={{
          flex: "0 0 80px",
          textAlign: "right",
          padding: 5,
          backgroundColor: "rgba(168, 50, 68,0.1)",
        }}
      >
        {logicalRender(
          transaction.type === "DR",
          <>{currencyPDF(transaction.amount)}</>
        )}
      </Text>
      <Text
        style={{
          flex: "0 0 80px",
          textAlign: "right",
          backgroundColor: "rgba(50, 168, 82,0.1)",
          padding: 5,
        }}
      >
        {logicalRender(
          transaction.type === "CR",
          <>{currencyPDF(transaction.amount)}</>
        )}
      </Text>
      <Text
        style={{
          flex: "0 0 100px",
          textAlign: "right",
          padding: 5,
          backgroundColor: "rgba(50, 70, 168, 0.1)",
        }}
      >
        {currencyPDF(transaction.nextBalance, true)}
      </Text>
    </PDFStackView>
  );
};

const TransactionSummary: React.FC<{
  transactions: BookEntry[];
  viewer: Book;
  getBookData: (id: string) => Book;
}> = ({ transactions, getBookData }) => {
  const transactionsGrouped = groupBy(
    transactions.filter((i) => i.transacionCategory === "simple"),
    "secondaryBook"
  );

  return null;
};

const useBookSummary = (
  transactions: BookEntry[],
  getBookData: (id: string) => Book
) => {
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
      const book = getBookData(i);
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

export const BookStatementPDFShort: React.FC<{
  fy: FY;
  company: Company;
  book: Book;
  getBookData: (id: string) => Book;
  getGroupData: (id: string) => Group;
}> = ({ fy, company, getBookData, book, getGroupData }) => {
  const summary = useBookSummary(book.transactions, getBookData);

  return (
    <PDFStackView
      direction="column"
      style={{
        width: "100%",
        border: "1px solid #000",
      }}
      g={4}
      p={8}
      wrap={book.transactionCount > 25 ? undefined : false}
    >
      <Text>
        {book.recordType === "account-book" ? "Account" : "Ledger"}
        &nbsp;Statement
      </Text>
      <PdfDestTitle
        id={`book-${book.id}`}
        title={`${(book as Book).name} (${
          getGroupData((book as Book).group)?.name ||
          (book as Book).group ||
          "Ungrouped"
        })`}
        style={{ fontWeight: "bold", fontSize: 11 }}
      />
      {/* {logicalRender(
            !!book.description,
            <Text>Description: {book.description}</Text>
          )} */}

      <PDFStackView g={2} p={0} style={{ alignItems: "center" }}>
        <Text>Balance:</Text>
        <Text
          style={{
            fontWeight: "bold",
            fontSize: 10,
            color: book.balance > 0 ? "darkgreen" : "red",
          }}
        >
          Rs. {currencyPDF(book.balance, true)}
        </Text>
      </PDFStackView>

      <PDFStackView g={2} direction="column">
        <Text style={{ fontWeight: "bold" }}>Transaction Details:</Text>
        <PDFStackView direction="column" g={0}>
          <TransactionHeader />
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
        </PDFStackView>
      </PDFStackView>
    </PDFStackView>
  );
};
