"use client";

import { SoloBookSection } from "@/core/book";
import { GroupSection } from "@/core/group";
import { Container, Stack } from "@mui/material";

export default function FYDashboardPage() {
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <SoloBookSection />
        <GroupSection />
      </Stack>
    </Container>
  );
}
