import { Company, FY, useFYWatch, useReportData } from "@/core/api";
import PDFBookStatementsPage2 from "@/core/api/book/PDFBookStatement";
import { PDFStackView } from "@/core/api/book/_common";
import { Container } from "@mui/material";
import { Document, PDFViewer, Page, Text } from "@react-pdf/renderer";
import { sortBy } from "lodash";
import React from "react";
import { PDFReportingTransactionTable } from "./GroupSummaryPDF";
import Summary from "./SummaryPrimary";

const Statements: React.FC<{
  fy: FY & { company: Company };
}> = ({ fy }) => {
  const { company, getBookData, getGroupData } = useReportData(fy);

  return (
    <>
      <Summary
        fy={fy}
        groups={fy.groups.filter((g) => g.type === "Ledger")}
        title="Capital Account"
      />
      {[...sortBy(fy.ledgers, "group")].map((acc) => {
        if (acc.transactionCount > 15) {
          return (
            <React.Fragment key={"pdf-" + acc.id}>
              <PDFBookStatementsPage2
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
        } else {
          return (
            <PDFBookStatementsPage2
              getGroupData={getGroupData}
              getBookData={getBookData}
              book={acc}
              key={"pdf-" + acc.id}
              company={company}
              fy={fy}
            />
          );
        }
      })}

      <Summary
        fy={fy}
        groups={fy.groups.filter((g) => g.type === "Account")}
        title="Balance Sheet"
      />
      {[...sortBy(fy.accounts, "group")].map((acc) => {
        if (acc.transactionCount > 15) {
          return (
            <React.Fragment key={"pdf-" + acc.id}>
              <Text style={{ marginVertical: -10 }} break>
                {" "}
              </Text>
              <PDFBookStatementsPage2
                getGroupData={getGroupData}
                getBookData={getBookData}
                book={acc}
                company={company}
                fy={fy}
              />
            </React.Fragment>
          );
        } else {
          return (
            <PDFBookStatementsPage2
              getGroupData={getGroupData}
              getBookData={getBookData}
              book={acc}
              key={"pdf-" + acc.id}
              company={company}
              fy={fy}
            />
          );
        }
      })}
    </>
  );
};

const PDFReportViewer: React.FC<{
  fy: FY & { company: Company };
}> = ({ fy }) => {
  const { company, getBookData } = useReportData(fy);

  return (
    <Document>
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
              border: "1px solid #000",
              fontSize: 12,
            }}
            g={4}
            p={8}
          >
            <Text style={{ fontWeight: "bold" }}>
              {company.name} / {fy.name}
            </Text>
            <Text style={{ flexGrow: 1 }} />

            <Text
              style={{ textAlign: "right" }}
              render={({ subPageNumber, subPageTotalPages }) => (
                <>
                  Page No.{subPageNumber} of {subPageTotalPages}
                </>
              )}
            />
          </PDFStackView>

          <PDFReportingTransactionTable
            fy={fy}
            id="report-capital-account"
            title={`Capital Account`}
            watch={fy.groups.filter((g) => g.type === "Ledger")}
            crForwardLabel="To Carry Forward"
            drForwardLabel="Error"
            additionalTransactions={[
              {
                name: "Capital Back Forward",
                balance: fy.capitalBackForward,
                bold: true,
              },
            ]}
            forceBoth
          />
          <PDFReportingTransactionTable
            fy={fy}
            id="report-balance-sheet"
            title={`Balance Sheet`}
            watch={fy.groups.filter((g) => g.type === "Account")}
            crForwardLabel="Short"
            drForwardLabel="Surplus"
            crDescription="Assets"
            drDescription="Liabilites"
            additionalTransactions={[
              {
                name: "Capital Account",
                balance: -fy.capitalCarryFoward,
                bold: true,
              },
            ]}
            forceBoth
          />
          <Statements fy={fy} />
        </PDFStackView>
      </Page>
    </Document>
  );
};

const BalanceSheetPDF: React.FC = () => {
  const fy = useFYWatch();

  return (
    <Container
      sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <PDFViewer
        style={{
          width: "100%",
          maxWidth: "480px",
          aspectRatio: 595 / 892,
        }}
      >
        <PDFReportViewer fy={fy} />
      </PDFViewer>
    </Container>
  );
};

export default BalanceSheetPDF;
