"use client";
import { useCurrentUserStrict } from "@/core/api";
import { Container, Stack } from "@mui/material";

export function UserFiles() {
  const user = useCurrentUserStrict();

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack spacing={2} direction={"row"} flexWrap={"wrap"}></Stack>
    </Container>
  );
}
