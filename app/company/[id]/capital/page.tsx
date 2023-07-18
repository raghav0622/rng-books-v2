"use client";

import { CapitalSummary } from "@/core";
import { Container } from "@mui/material";

export default function CapitalPage() {
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <CapitalSummary />
    </Container>
  );
}
