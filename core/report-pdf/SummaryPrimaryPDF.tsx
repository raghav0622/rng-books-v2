import { Text } from "@react-pdf/renderer";
import React from "react";
import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Group } from "../group/_schema";
import { PDFReportingTransactionTable } from "./GroupSummaryPDF";
import { PdfDestTitle } from "./PdfDestTitle";
import { useReportData } from "./useReportData";

const Summary: React.FC<{
  fy: FY & { company: Company };
  title: string;
  groups: Group[];
  destId?: string;
}> = ({ fy, title, groups, destId }) => {
  const { getBookData, getGroupData } = useReportData(fy);

  return (
    <>
      <Text break> </Text>
      <PdfDestTitle
        id={destId}
        title={`Summary: ${title}`}
        style={{ textAlign: "center", fontSize: 12, fontWeight: "bold" }}
      />

      {groups
        .filter((g) => !!g.summarize)
        .map((g) => {
          return (
            <PDFReportingTransactionTable
              fy={fy}
              id={"report-groups" + g.id}
              key={"report-groups" + g.id}
              title={g.name}
              watch={g.watch.map((w) =>
                w.recordType === "group"
                  ? getGroupData(w.id)
                  : getBookData(w.id)
              )}
              forceBoth
              crForwardLabel="Net CR"
              drForwardLabel="Net CR"
            />
          );
        })}
    </>
  );
};

export default Summary;
