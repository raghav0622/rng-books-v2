"use client";

import TabContext from "@mui/lab/TabContext";
import TabList from "@mui/lab/TabList";
import TabPanel from "@mui/lab/TabPanel";
import { Container, Stack, Tab } from "@mui/material";
import { useState } from "react";
import { GroupSection, useGroupsList } from "../api/group";

export default function DashboardPage() {
  const { groups } = useGroupsList();

  const [value, setValue] = useState<"Accounts" | "Ledgers">("Accounts");

  const handleChange = (
    event: React.SyntheticEvent,
    newValue: "Accounts" | "Ledgers"
  ) => {
    setValue(newValue);
  };

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <TabContext value={value}>
        <Stack gap={2}>
          <TabList onChange={handleChange} aria-label="lab API tabs example">
            <Tab label="Accounts" value="Accounts" />
            <Tab label="Ledgers" value="Ledgers" />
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
        </Stack>
      </TabContext>
    </Container>
  );
}
