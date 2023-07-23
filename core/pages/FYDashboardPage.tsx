"use client";

import { Container, Stack } from "@mui/material";
import { useAccountData, useFYState } from "../api";
import { GroupedBooks, ViewCard_Group } from "../components";

export default function FYDashboardPage() {
  const { primaryAccounts } = useAccountData();
  const { groups: g, books: b } = useFYState();
  const books = b.filter((i) => i.type === "Account" && !!!i.group);
  const groups = g.filter((i) => i.type === "Account" && !!!i.group);
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2} direction={"row"} flexWrap={"wrap"}>
        <GroupedBooks title="Solo Riders" books={books} />
        {groups.map((g) => (
          <ViewCard_Group key={"grouped" + g.id} id={g.id} />
        ))}
      </Stack>
    </Container>
  );
}
