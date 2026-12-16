"use client";

import { useFYWatch } from "../state";
import { PDFViewer } from "@react-pdf/renderer";
import React, { useMemo } from "react";
import { BalanceSheetPDFDocument } from "./BalanceSheetPDF";
import { resetPdfIndexPages } from "./pdfIndex";

const BalanceSheetPDFViewer: React.FC = () => {
  const fy = useFYWatch();

  const fytoShare = useMemo(() => {
    resetPdfIndexPages();
    return fy;
  }, [fy]);

  return (
    <PDFViewer
      style={{
        marginHorizontal: "auto",
        width: "100%",
        maxWidth: "480px",
        aspectRatio: 595 / 892,
      }}
    >
      <BalanceSheetPDFDocument fy={fytoShare} />
    </PDFViewer>
  );
};

export default BalanceSheetPDFViewer;
