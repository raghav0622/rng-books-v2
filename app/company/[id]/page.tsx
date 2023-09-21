"use client";

import { useFYWatch } from "@/core";
import { ReportTable } from "@/core/report/ReportTableOld";
import { Container, Stack } from "@mui/material";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";

import TabContext from "@mui/lab/TabContext";
import TabPanel from "@mui/lab/TabPanel";
import { useState } from "react";

export default function DashboardPage() {
  const fy = useFYWatch();

  const [value, setValue] = useState("1");

  const handleChange = (event: React.SyntheticEvent, newValue: string) => {
    setValue(newValue);
  };

  return (
    <Container maxWidth="md" sx={{ my: 2 }}>
      <TabContext value={value}>
        <Tabs value={value} onChange={handleChange} centered>
          <Tab label="Balance Sheet" value="1" />
          <Tab label="Capital A/c" value="2" />
        </Tabs>
        <TabPanel value="1">
          <Stack gap={4}>
            <ReportTable
              crForwardLabel="Surplus"
              drForwardLabel="Short"
              fy={fy}
              id="yolo-balance sheet"
              title="Balance Sheet"
              watch={fy.groups.filter((g) => g.type === "Account")}
              additionalTransactions={[
                {
                  name: "Capital A/c",
                  balance: -fy.capitalCarryFoward,
                  bold: true,
                },
              ]}
              totals
            />
            {fy.groups
              .filter((g) => g.type === "Account" && !!g.summarize)
              .map((group) => {
                return (
                  <ReportTable
                    key={"balancesheet-group-" + group.id}
                    crForwardLabel="Trf. To Balance Sheet"
                    drForwardLabel="Trf. To Balance Sheet"
                    fy={fy}
                    id={"yolo-balancesheet-groups" + group.id}
                    title={group.name}
                    watch={[group]}
                    forceGroupsToBooks
                    totals
                  />
                );
              })}
          </Stack>
        </TabPanel>

        <TabPanel value="2">
          <Stack gap={4}>
            <ReportTable
              crForwardLabel="Trf. To Balance Sheet"
              drForwardLabel="Error!"
              fy={fy}
              id="yolo-capital"
              title="Capital A/c"
              watch={fy.groups.filter((g) => g.type === "Ledger")}
              additionalTransactions={[
                {
                  name: "Capital Carry Forward",
                  balance: fy.capitalBackForward,
                  bold: true,
                },
              ]}
              totals
            />
            {fy.groups
              .filter((g) => g.type === "Ledger" && !!g.summarize)
              .map((group) => {
                return (
                  <ReportTable
                    key={"capital-group-" + group.id}
                    crForwardLabel="Trf. To Capital Account"
                    drForwardLabel="Trf. To Capital Account"
                    fy={fy}
                    id={"yolo-capital-groups" + group.id}
                    title={group.name}
                    forceGroupsToBooks
                    watch={[group]}
                    totals
                  />
                );
              })}
          </Stack>
        </TabPanel>
      </TabContext>
    </Container>
  );
}
