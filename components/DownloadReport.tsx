"use client";

import { useFYWatch } from "@/core";
import { BalanceSheetPDFDocument } from "@/core/report-pdf/BalanceSheetPDF";
import { usePDF } from "@react-pdf/renderer";

export const DownloadReport = () => {
  const fy = useFYWatch();

  const [instance] = usePDF({
    document: <BalanceSheetPDFDocument fy={fy} />,
  });

  // if (instance.loading || !!!instance.url) {
  return null;
  // }

  // return (
  //   <ShortcutIconButton
  //     size="small"
  //     title="Download Statement"
  //     color="primary"
  //     shortcut={"SHIFT+P"}
  //     component={"a"}
  //     href={instance.url}
  //     download={fy.company.name + "-statement"}
  //   >
  //     <Download fontSize="inherit" />
  //   </ShortcutIconButton>
  // );
};

export default DownloadReport;
