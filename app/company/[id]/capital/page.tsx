"use client";

import { ViewCapitalAccount } from "@/core/capital/components";
import { Container } from "@mui/material";

export default function CapitalPage() {
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <ViewCapitalAccount />
    </Container>
  );
}
