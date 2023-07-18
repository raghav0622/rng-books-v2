"use client";

import { GroupSection, SoloBookSection } from "@/core";
import { Container, Stack } from "@mui/material";

export default function ComapnyDashboard() {
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <SoloBookSection />
        <GroupSection />
      </Stack>
    </Container>
  );
}
