"use client";

import { Container } from "@mui/material";
import { ViewCard_Group } from "../components";

export default function DashboardLedgerPage({ id }: { id: string }) {
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <ViewCard_Group id={id} />
    </Container>
  );
}
