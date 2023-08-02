import { Page, Text, View } from "@react-pdf/renderer";
import React from "react";
import { Company, FY, useReportData } from "../api";
import { PDFReportingTransactionTable } from "../pdf-components/_TransTable";

const PDFBalanceSheet: React.FC<{ fy: FY; company: Company }> = ({
  fy,
  company,
}) => {
  const { primaryCapitalGroups, capital, balanceSheetWatch, bsGroupsWatchBs } =
    useReportData(fy);

  return (
    <Page
      wrap
      size="A4"
      style={{
        padding: "16px",
        paddingLeft: "50px",
        fontSize: "10px",
      }}
    >
      <View
        fixed
        style={{
          marginBottom: "16px",
          display: "flex",
          padding: "8px",
          gap: "8px",
          border: "1px solid #000",
          flexDirection: "row",
          width: "100%",
        }}
      >
        <Text>{company.name}</Text>
        <Text style={{ flexGrow: 1 }}></Text>
        <Text>Balance Sheet Report - {fy.name}</Text>
      </View>
      <View
        style={{
          display: "flex",
          gap: "16px",
          flexDirection: "row",
          flexWrap: "wrap",
          fontSize: "10px",
        }}
      >
        {primaryCapitalGroups.map((g) => (
          <PDFReportingTransactionTable
            fy={fy}
            id={"report-capital-group" + g.id}
            title={`${g.name}`}
            watch={g.watch}
            crForwardLabel="Net Cr"
            drForwardLabel="Net Dr"
            key={"capital-group" + g.id}
          />
        ))}
        <PDFReportingTransactionTable
          id="report-capital"
          fy={fy}
          title={`Capital Account`}
          watch={capital.watch}
          crForwardLabel="To Balance C/F"
          drForwardLabel="Capital Short"
          additionalTransactions={[
            {
              name: "By Balance B/F",
              balance: capital.backForward,
              bold: true,
            },
          ]}
          forceBoth
        />
        <PDFReportingTransactionTable
          fy={fy}
          id="report-balance-sheet"
          title={`Balance Sheet`}
          watch={balanceSheetWatch}
          crForwardLabel="Short"
          drForwardLabel="Surplus"
          watchUpdater={(w) => ({
            ...w,
            balance: w.type === "Ledger" ? -w.balance : w.balance,
          })}
          crDescription="Assets"
          drDescription="Liabilites"
          additionalTransactions={[
            {
              name: "Capital Account",
              balance: -capital.carryForward,
              bold: true,
            },
          ]}
          forceBoth
        />
        {bsGroupsWatchBs.map((group) => (
          <PDFReportingTransactionTable
            fy={fy}
            id={"report-bs-groups" + group.id}
            title={group.name}
            watch={group.watch}
            crForwardLabel="Net Cr"
            drForwardLabel="Net Dr"
            watchUpdater={(w) => ({
              ...w,
              balance: w.type === "Ledger" ? -w.balance : w.balance,
            })}
            crDescription="Assets"
            drDescription="Liabilites"
            key={"balancesheetgroups--group" + group.id}
          />
        ))}
      </View>
      <View style={{ flex: "1 0 auto" }} />
      <View
        fixed
        style={{
          marginTop: "16px",
          display: "flex",
          padding: "8px",
          gap: "8px",
          border: "1px solid #000",
          flexDirection: "row",
          width: "100%",
        }}
      >
        <Text
          style={{ textAlign: "right" }}
          render={({ subPageNumber, subPageTotalPages }) => (
            <>
              Page No.{subPageNumber} of {subPageTotalPages}
            </>
          )}
        />
        <Text style={{ flexGrow: 1 }}></Text>
        <Text>Balance Sheet Report - {fy.name}</Text>
      </View>
    </Page>
  );
};

export default PDFBalanceSheet;
