import { Container } from "@mui/material";
import { PDFViewer } from "@react-pdf/renderer";
import React from "react";
import { Company, FY } from "../api";
import { BalanceSheetReportDocument } from "../pdf-components";

const PDFReportPage: React.FC<{ fy: FY; company: Company }> = ({
  fy,
  company,
}) => {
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
        <BalanceSheetReportDocument fy={fy} company={company} />
      </PDFViewer>
    </Container>
  );
};

export default PDFReportPage;
