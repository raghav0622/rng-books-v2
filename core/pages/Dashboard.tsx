"use client";

import { fireDateString } from "@/schema-utils";
import TabContext from "@mui/lab/TabContext";
import TabList from "@mui/lab/TabList";
import TabPanel from "@mui/lab/TabPanel";
import { Card, Container, Stack, Tab } from "@mui/material";
import { useState } from "react";
import { useVouchersList } from "../api";
import { GroupSection, useGroupsList } from "../api/group";

export default function DashboardPage() {
  const { groups } = useGroupsList();
  const { transactions } = useVouchersList();
  const [value, setValue] = useState<"Accounts" | "Ledgers" | "Transactions">(
    "Accounts"
  );

  const handleChange = (
    event: React.SyntheticEvent,
    newValue: "Accounts" | "Ledgers" | "Transactions"
  ) => {
    setValue(newValue);
  };

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <TabContext value={value}>
        <Stack gap={2}>
          <TabList onChange={handleChange}>
            <Tab label="Accounts" value="Accounts" />
            <Tab label="Ledgers" value="Ledgers" />
            <Tab label="Transactions" value="Transactions" />
          </TabList>
          <TabPanel value="Accounts" sx={{ p: 0 }}>
            <Stack gap={2}>
              {groups
                .filter((i) => i.type === "Account")
                .map((group) => (
                  <GroupSection
                    group={group.id}
                    key={group.id + "group-card"}
                  />
                ))}
            </Stack>
          </TabPanel>
          <TabPanel value="Ledgers" sx={{ p: 0 }}>
            <Stack gap={2}>
              {groups
                .filter((i) => i.type === "Ledger")
                .map((group) => (
                  <GroupSection
                    group={group.id}
                    key={group.id + "group-card"}
                  />
                ))}
            </Stack>
          </TabPanel>
          <TabPanel value="Transactions" sx={{ p: 0 }}>
            <Stack gap={2}>
              {transactions.map((transaction) => (
                <Card key={transaction.id}>
                  {transaction.particular || null} {transaction.amount}{" "}
                  {transaction.type} {fireDateString(transaction.date)}
                </Card>
              ))}
            </Stack>
          </TabPanel>
        </Stack>
      </TabContext>
    </Container>
  );
}
