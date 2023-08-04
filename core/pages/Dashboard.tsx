"use client";

import { Container, Stack } from "@mui/material";
import { AccountCard, useAccountsList } from "../api";

export default function DashboardPage() {
  const { accounts } = useAccountsList();
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack direction="row" flexWrap="wrap" gap={2}>
        {accounts.map((acc) => (
          <AccountCard account={acc} key={acc.id + "account-card"} />
        ))}
      </Stack>
    </Container>
  );
}
