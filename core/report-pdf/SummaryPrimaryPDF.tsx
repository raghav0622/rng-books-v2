import { Text } from "@react-pdf/renderer";
import React from "react";
import { Company } from "../company";
import { FY } from "../fy";
import { Group } from "../group";
import { PDFReportingTransactionTable } from "./GroupSummaryPDF";
import { useReportData } from "./useReportData";

const Summary: React.FC<{
  fy: FY & { company: Company };
  title: string;
  groups: Group[];
}> = ({ fy, title, groups }) => {
  const { company, getBookData, getGroupData } = useReportData(fy);

  return (
    <>
      <Text style={{ textAlign: "center", fontSize: 12 }} break={true}>
        Summary: {title}
      </Text>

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
