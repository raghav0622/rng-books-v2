"use client";

import { Container, Stack } from "@mui/material";
import { useFYState, useReportData } from "../api";
import { ViewCard_Group } from "../components";

export default function DashboardPage() {
  const fy = useFYState();
  const { bsGroups } = useReportData(fy);
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        {bsGroups.map((g) => (
          <ViewCard_Group key={"grouped" + g.id} id={g.id} />
        ))}
      </Stack>
    </Container>
  );
}
