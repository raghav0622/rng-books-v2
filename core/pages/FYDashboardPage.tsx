"use client";

import { Container, Stack } from "@mui/material";
import { useAccountData } from "../api";
import { GroupedBooks } from "../components";

export default function FYDashboardPage() {
  const { primaryAccounts } = useAccountData();

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <GroupedBooks books={primaryAccounts} title="Primary Accounts" />
        {/* {primaryGroups.map((g) => (
          <ViewCard_Group key={"grouped" + g.id} id={g.id} />
        ))} */}
      </Stack>
    </Container>
  );
}
