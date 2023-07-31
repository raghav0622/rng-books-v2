import { Document, Page, StyleSheet } from "@react-pdf/renderer";
import { Company, FY } from "../api";
import { BalanceSheetPDF } from "./_BalanceSheet";
import { FixedHeader } from "./_fixed-header";

// Create styles
const styles = StyleSheet.create({
  page: {
    display: "flex",
    gap: "16px",
    padding: "16px",
    paddingLeft: "50px",
    flexDirection: "row",
    flexWrap: "wrap",
    fontSize: "10px",
  },
});

// Create Document Component
export const BalanceSheetReportDocument: React.FC<{
  fy: FY;
  company: Company;
}> = ({ fy, company }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <FixedHeader fy={fy} company={company} />
      <BalanceSheetPDF fy={fy} />
    </Page>
  </Document>
);
