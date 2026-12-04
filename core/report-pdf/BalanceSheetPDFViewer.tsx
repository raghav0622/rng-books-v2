"use client";

import { useFYWatch, useSyncStateAPI } from "../state";
import { PDFViewer } from "@react-pdf/renderer";
import React, { useMemo } from "react";
import { BalanceSheetPDFDocument } from "./BalanceSheetPDF";
import { resetPdfIndexPages } from "./pdfIndex";

const BalanceSheetPDFViewer: React.FC = () => {
  const fy = useFYWatch();
  const { synced } = useSyncStateAPI();

  const fytoShare = useMemo(() => {
    resetPdfIndexPages();
    return fy;
  }, [synced, fy.id, fy.name]);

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
