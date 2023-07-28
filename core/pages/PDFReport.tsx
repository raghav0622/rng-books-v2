import { Container } from "@mui/material";
import { PDFViewer } from "@react-pdf/renderer";
import React from "react";
import { FY } from "../api";
import { BalanceSheetReportDocument } from "../pdf-components";

const PDFReportPage: React.FC<{ fy: FY }> = ({ fy }) => {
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
        <BalanceSheetReportDocument fy={fy} />
      </PDFViewer>
    </Container>
  );
};

export default PDFReportPage;
