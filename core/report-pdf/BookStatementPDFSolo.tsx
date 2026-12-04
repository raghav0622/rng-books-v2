import { Font, Page, Text, View } from "@react-pdf/renderer";
import React from "react";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Book } from "../voucher/_schema";

import { fireDateString, logicalRender } from "@/schema-utils";

import { Dictionary, groupBy, sortBy } from "lodash";
import { AccountBook } from "../account";
import { BookEntry } from "../voucher/_schema";
import { PDFStackView, currencyPDF } from "./Common";

Font.register({
  family: "Roboto",
  fonts: [
    {
      src: "/font-Roboto/Roboto-Medium.ttf",
      fontWeight: "normal",
    },
    {
      src: "/font-Roboto/Roboto-Black.ttf",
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
};

const TransactionHeader: React.FC = () => {
  return (
    <PDFStackView
      wrap={false}
      p={0}
      g={0}
      fixed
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

export const TransactionSummary: React.FC<{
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

export const PDFBookStatementsPages: React.FC<{
  fy: FY;
  company: Company;
  book: Book;
  getBookData: (id: string) => Book;
}> = ({ fy, company, getBookData, book }) => {
  const summary = useBookSummary(book.transactions, getBookData);

  return (
    <Page
      wrap
      size="A4"
      style={{
        padding: "16px",
        paddingLeft: "50px",
        fontSize: 8,
        fontFamily: "Roboto",
      }}
    >
      <PDFStackView
        fixed
        direction="column"
        style={{
          width: "100%",
          marginBottom: 8,
        }}
        g={8}
      >
        <PDFStackView
          style={{
            border: "1px solid #D3D3D3",
          }}
          p={4}
        >
          <Text style={{ fontWeight: "bold" }}>
            {company.name} / {fy.name}
          </Text>
          <Text style={{ flexGrow: 1 }} />

          <Text
            style={{ textAlign: "right" }}
            render={({ subPageNumber, subPageTotalPages }) =>
              `Page No.${subPageNumber} of ${subPageTotalPages}`
            }
          />
        </PDFStackView>
        <PDFStackView
          direction="column"
          style={{
            display: "flex",
            border: "1px solid #d3d3d3",
          }}
          p={4}
          g={8}
        >
          <PDFStackView p={0} style={{ alignItems: "flex-end" }} g={0}>
            <Text>
              {book.recordType === "account-book" ? "Account" : "Ledger"}
              &nbsp;Statement of:&nbsp;
            </Text>
            <Text style={{ fontWeight: "bold", fontSize: 11 }}>
              {(book as AccountBook).name}
              {(() => {
                const groupName = fy.groups.find(
                  (group) => group.id === (book as AccountBook).group
                )?.name;
                return groupName ? ` (${groupName})` : "";
              })()}
            </Text>
          </PDFStackView>
          {logicalRender(
            !!book.description,
            <Text>Description: {book.description}</Text>
          )}
          {logicalRender(
            Boolean(
              (book as AccountBook).accountNumber ||
                (book as AccountBook).ifscCode
            ),
            <PDFStackView p={0} style={{ alignItems: "flex-end" }} g={10}>
              <PDFStackView g={2} p={0}>
                <Text>A/c No.:</Text>
                <Text style={{ fontWeight: "bold" }}>
                  {(book as AccountBook).accountNumber}
                </Text>
              </PDFStackView>
              <PDFStackView g={2} p={0}>
                <Text>IFSC Code:</Text>
                <Text style={{ fontWeight: "bold" }}>
                  {(book as AccountBook).ifscCode}
                </Text>
              </PDFStackView>
            </PDFStackView>
          )}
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
            {book.lastTransactionDate ? (
              <Text>As on {fireDateString(book.lastTransactionDate)}</Text>
            ) : null}
          </PDFStackView>
        </PDFStackView>
      </PDFStackView>

      <PDFStackView g={8} direction="column">
        <PDFStackView g={2} direction="column">
          <Text style={{ fontWeight: "bold" }}>Summary for Accounts:</Text>
          <PDFStackView direction="row" flexWrap g={4}>
            {summary.accounts.map((account) => {
              return (
                <PDFStackView
                  p={4}
                  g={2}
                  key={account.id + book.id + "summary"}
                  direction="column"
                  style={{
                    border: "1px solid #d3d3d3",
                    color: account.balance > 0 ? "darkgreen" : "red",
                  }}
                >
                  <Text>{account.name}</Text>
                  <Text>Rs. {currencyPDF(account.balance, true)}</Text>
                </PDFStackView>
              );
            })}
          </PDFStackView>
        </PDFStackView>

        <PDFStackView g={2} direction="column">
          <Text style={{ fontWeight: "bold" }}>Summary for Ledgers:</Text>
          <PDFStackView direction="row" flexWrap g={4}>
            {summary.ledgers.map((ledgers) => {
              return (
                <PDFStackView
                  p={4}
                  g={2}
                  key={ledgers.id + book.id + "summary"}
                  direction="column"
                  style={{
                    border: "1px solid #d3d3d3",
                    color: ledgers.balance > 0 ? "darkgreen" : "red",
                  }}
                >
                  <Text>{ledgers.name}</Text>
                  <Text>Rs. {currencyPDF(ledgers.balance, true)}</Text>
                </PDFStackView>
              );
            })}
          </PDFStackView>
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
    </Page>
  );
};

export default PDFBookStatementsPages;
