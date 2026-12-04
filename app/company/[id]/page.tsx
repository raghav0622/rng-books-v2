"use client";

import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  statementWatch,
  useFYWatch,
} from "@/core";
import { ReportTable } from "@/core/report/ReportTableOld";
import { CapitalOpeningEditor } from "./CapitalOpening";
import { Container, Stack, Typography } from "@mui/material";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";

import TabContext from "@mui/lab/TabContext";
import TabPanel from "@mui/lab/TabPanel";
import { useState } from "react";

export default function DashboardPage() {
  const fy = useFYWatch();

  const [value, setValue] = useState("1");

  const handleChange = (_event: React.SyntheticEvent, newValue: string) => {
    setValue(newValue);
  };

  return (
    <Container
      maxWidth="lg"
      sx={{
        py: { xs: 2, sm: 3, md: 4 },
        px: { xs: 1.5, sm: 2, md: 3 },
      }}
    >
      <Stack spacing={0.5} sx={{ mb: { xs: 1.5, sm: 2 } }}>
        <Typography
          variant="h4"
          sx={{ fontSize: { xs: "1.5rem", sm: "2rem", md: "2.125rem" } }}
        >
          Statements
        </Typography>
        <Typography color="text.secondary" variant="body2">
          {fy.name} · balance sheet and capital account
        </Typography>
      </Stack>
      <TabContext value={value}>
        <Tabs
          value={value}
          onChange={handleChange}
          variant="scrollable"
          scrollButtons={false}
          allowScrollButtonsMobile
          sx={{
            mb: { xs: 1.5, sm: 2 },
            borderBottom: 1,
            borderColor: "divider",
            minHeight: 40,
            "& .MuiTab-root": {
              minHeight: 40,
              px: { xs: 1.5, sm: 2 },
              fontSize: { xs: "0.875rem", sm: "0.95rem" },
            },
          }}
        >
          <Tab label="Balance Sheet" value="1" />
          <Tab label="Capital A/c" value="2" />
        </Tabs>
        <TabPanel value="1" sx={{ p: 0 }}>
          <Stack gap={{ xs: 2, sm: 3, md: 4 }}>
            <ReportTable
              crForwardLabel="Surplus"
              drForwardLabel="Short"
              fy={fy}
              id="balance-sheet"
              title="Balance Sheet"
              watch={statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID)}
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
              .filter(
                (g) =>
                  g.type === "Account" &&
                  !!g.summarize &&
                  g.id !== BALANCE_SHEET_GROUP_ID
              )
              .map((group) => {
                return (
                  <ReportTable
                    key={"balancesheet-group-" + group.id}
                    crForwardLabel="Trf. To Balance Sheet"
                    drForwardLabel="Trf. To Balance Sheet"
                    fy={fy}
                    id={"balance-sheet-group-" + group.id}
                    title={group.name}
                    watch={[group]}
                    forceGroupsToBooks
                    totals
                  />
                );
              })}
          </Stack>
        </TabPanel>

        <TabPanel value="2" sx={{ p: 0 }}>
          <Stack gap={{ xs: 2, sm: 3, md: 4 }}>
            <CapitalOpeningEditor />
            <ReportTable
              crForwardLabel="Trf. To Balance Sheet"
              drForwardLabel="Error!"
              fy={fy}
              id="capital-account"
              title="Capital A/c"
              watch={statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID)}
              additionalTransactions={[
                {
                  name: "Opening capital",
                  balance: fy.capitalBackForward,
                  bold: true,
                },
              ]}
              totals
            />
            {fy.groups
              .filter(
                (g) =>
                  g.type === "Ledger" &&
                  !!g.summarize &&
                  g.id !== CAPITAL_ACCOUNT_GROUP_ID
              )
              .map((group) => {
                return (
                  <ReportTable
                    key={"capital-group-" + group.id}
                    crForwardLabel="Trf. To Capital Account"
                    drForwardLabel="Trf. To Capital Account"
                    fy={fy}
                    id={"capital-group-" + group.id}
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
