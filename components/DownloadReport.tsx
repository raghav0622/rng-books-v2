"use client";

import { BalanceSheetPDFDocument, useFYWatch } from "@/core";
import { Download } from "@mui/icons-material";
import { pdf } from "@react-pdf/renderer";
import FileSaver from "file-saver";
import { ShortcutIconButton } from "./ShortcutIconButton";

import { Backdrop, Typography } from "@mui/material";
import { useState } from "react";

export const DownloadReport = () => {
  const fy = useFYWatch();
  const [open, setOpen] = useState(false);

  return (
    <>
      <ShortcutIconButton
        size="small"
        title="Download Report"
        color="primary"
        shortcut={"SHIFT+P"}
        onClick={async () => {
          await setOpen(true);
          await new Promise((resolve) => setTimeout(resolve, 100));
          const blob = await pdf(<BalanceSheetPDFDocument fy={fy} />).toBlob();

          await setOpen(false);
          FileSaver.saveAs(
            blob,
            `Report ${fy.company.name} - ${
              fy.name
            } - as on ${new Date().toString()}`
          );
        }}
      >
        <Download fontSize="inherit" />
      </ShortcutIconButton>

      <Backdrop sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }} open={open}>
        <Typography variant="h6">Generating Statement</Typography>
      </Backdrop>
    </>
  );
};
