import { Container } from "@mui/material";
import { Document, PDFViewer } from "@react-pdf/renderer";
import React from "react";
import {
  Company,
  FY,
  useCompanyState,
  useFYWatch,
  useReportData,
} from "../api";
import PDFBalanceSheet from "../pdf-pages/BalanceSheetPage";
import BookStatementsPages from "../pdf-pages/BookStatementsPages";

const PDFReportViewer: React.FC<{ fy: FY; company: Company }> = ({
  fy,
  company,
}) => {
  const { accountSatements, ledgerStatements, getBookData } = useReportData(fy);
  return (
    <Document>
      <PDFBalanceSheet fy={fy} company={company} />

      <BookStatementsPages
        key={"balancesheet-statement-account"}
        title={"Accounts Statement"}
        getBookData={getBookData}
        company={company}
        fy={fy}
        books={accountSatements}
      />
      <BookStatementsPages
        key={"balancesheet-statement-ledgers"}
        title={"Ledger Statement"}
        getBookData={getBookData}
        company={company}
        fy={fy}
        books={ledgerStatements}
      />
    </Document>
  );
};

const PDFReportPage: React.FC = () => {
  const fy = useFYWatch();
  const { company } = useCompanyState();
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
        <PDFReportViewer fy={fy} company={company} />
      </PDFViewer>
    </Container>
  );
};

export default PDFReportPage;
