"use client";

import { Container, Stack } from "@mui/material";
import { GroupCard, useAccountGroupsList } from "../api/group";

export default function DashboardPage() {
  const groups = useAccountGroupsList();
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        {groups.map((group) => (
          <GroupCard group={group} key={group.id + "group-card"} />
        ))}
        {/* <Stack direction="row" flexWrap="wrap" gap={2}>
          {accounts.map((acc) => (
            <AccountCard account={acc} key={acc.id + "account-card"} />
          ))}
        </Stack> */}
      </Stack>
    </Container>
  );
}
