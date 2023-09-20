"use client";

import { DisplayGroups, useFYWatch } from "@/core";
import { Container, Stack } from "@mui/material";

export default function AccountsPage() {
  const fy = useFYWatch();

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <DisplayGroups watch={fy.groups.filter((g) => g.type === "Account")} />
      </Stack>
    </Container>
  );
}
