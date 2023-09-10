import { Company, FY, useFYWatch, useReportData } from "@/core/api";
import PDFBookStatementsPage2 from "@/core/api/book/PDFBookStatement";
import { PDFStackView } from "@/core/api/book/_common";
import { Container } from "@mui/material";
import { Document, PDFViewer, Page, Text } from "@react-pdf/renderer";
import React from "react";

const PDFReportViewer: React.FC<{
  fy: FY & { company: Company };
}> = ({ fy }) => {
  const { company, getBookData, getGroupData } = useReportData(fy);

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
          {[...fy.accounts, ...fy.ledgers].map((acc) => {
            if (acc.transactionCount > 25) {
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
        </PDFStackView>
      </Page>
    </Document>
  );
};

const ReportPDF: React.FC = () => {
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

export default ReportPDF;
