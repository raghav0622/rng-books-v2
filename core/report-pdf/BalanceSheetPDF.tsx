import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  statementWatch,
} from "../group/_schema";
import { Document, Page, Text } from "@react-pdf/renderer";
import { sortBy } from "lodash";
import React from "react";
import { BookStatementPDFShort } from "./BookStatementPDFShort";
import { PDFStackView } from "./Common";
import { PDFReportingTransactionTable } from "./GroupSummaryPDF";
import { ReportIndex } from "./ReportIndex";
import Summary from "./SummaryPrimaryPDF";
import { useReportData } from "./useReportData";

const SummaryStatementsForBalanceSheetAndCapitalAccount: React.FC<{
  fy: FY & { company: Company };
}> = ({ fy }) => {
  const { company, getBookData, getGroupData } = useReportData(fy);

  return (
    <>
      <Summary
        fy={fy}
        groups={fy.groups.filter((g) => g.type === "Ledger")}
        title="Capital A/c"
        destId="summary-capital"
      />

      <Summary
        fy={fy}
        groups={fy.groups.filter((g) => g.type === "Account")}
        title="Balance Sheet"
        destId="summary-balance-sheet"
      />
      {[...sortBy(fy.ledgers, ["group", "name"])].map((acc) => {
        if (acc.transactionCount > 15) {
          return (
            <React.Fragment key={"pdf-" + acc.id}>
              <BookStatementPDFShort
                getGroupData={getGroupData}
                getBookData={getBookData}
                book={acc}
                company={company}
                fy={fy}
              />
              <Text style={{ marginVertical: -10 }} break>
                {" "}
              </Text>
            </React.Fragment>
          );
        }
        return (
          <BookStatementPDFShort
            getGroupData={getGroupData}
            getBookData={getBookData}
            book={acc}
            key={"pdf-" + acc.id}
            company={company}
            fy={fy}
          />
        );
      })}
      {[...sortBy(fy.accounts, ["group", "name"])].map((acc) => {
        if (acc.transactionCount > 15) {
          return (
            <React.Fragment key={"pdf-" + acc.id}>
              <Text style={{ marginVertical: -10 }} break>
                {" "}
              </Text>
              <BookStatementPDFShort
                getGroupData={getGroupData}
                getBookData={getBookData}
                book={acc}
                company={company}
                fy={fy}
              />
            </React.Fragment>
          );
        }
        return (
          <BookStatementPDFShort
            getGroupData={getGroupData}
            getBookData={getBookData}
            book={acc}
            key={"pdf-" + acc.id}
            company={company}
            fy={fy}
          />
        );
      })}
    </>
  );
};

export const BalanceSheetPDFDocument: React.FC<{
  fy: FY & { company: Company };
}> = ({ fy }) => {
  return (
    <Document title={`${fy.company.name} · ${fy.name} report`}>
      <Page
        wrap
        size="A4"
        style={{
          paddingTop: 16,
          paddingBottom: 20,
          paddingHorizontal: 28,
          paddingLeft: 40,
          fontSize: 8,
          fontFamily: "Roboto",
          color: "#1c2430",
        }}
        bookmark={`${fy.company.name} / ${fy.name}`}
      >
        <PDFStackView
          direction="column"
          style={{
            width: "100%",
          }}
          g={10}
        >
          <PDFStackView
            fixed
            direction="row"
            style={{
              width: "100%",
              borderBottomWidth: 1.5,
              borderBottomColor: "#1f3a5f",
              fontSize: 10,
              paddingBottom: 6,
              marginBottom: 2,
            }}
            g={4}
            p={0}
          >
            <Text style={{ fontWeight: "bold", color: "#1f3a5f" }}>
              {fy.company.name}
            </Text>
            <Text style={{ color: "#5e6872" }}>/ {fy.name}</Text>
            <Text style={{ flexGrow: 1 }} />
            <Text
              style={{ textAlign: "right", color: "#5e6872" }}
              render={({ subPageNumber, subPageTotalPages }) =>
                `Page ${subPageNumber} of ${subPageTotalPages}`
              }
            />
          </PDFStackView>

          <ReportIndex fy={fy} />
          <PDFReportingTransactionTable
            fy={fy}
            id="report-capital-account"
            destId="capital-account"
            title={`Capital A/c`}
            watch={statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID)}
            crForwardLabel="To Carry Forward"
            drForwardLabel="Error"
            additionalTransactions={[
              {
                name: "Opening capital",
                balance: fy.capitalBackForward,
                bold: true,
              },
            ]}
            forceBoth
          />
          <PDFReportingTransactionTable
            fy={fy}
            id="report-balance-sheet"
            destId="balance-sheet"
            title={`Balance Sheet`}
            watch={statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID)}
            crForwardLabel="Short"
            drForwardLabel="Surplus"
            crDescription="Assets"
            drDescription="Liabilites"
            additionalTransactions={[
              {
                name: "Capital A/c",
                balance: -fy.capitalCarryFoward,
                bold: true,
              },
            ]}
            forceBoth
          />
          <SummaryStatementsForBalanceSheetAndCapitalAccount fy={fy} />
        </PDFStackView>
      </Page>
    </Document>
  );
};
