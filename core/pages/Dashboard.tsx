"use client";

import { Container, Stack } from "@mui/material";
import { useFYState } from "../api";
import { GroupedBooks, ViewCard_Group } from "../components";

export default function DashboardPage() {
  const { groups: g, books: b } = useFYState();
  const books = b.filter((i) => !!!i.group);
  const groups = g.filter((i) => !!!i.group);
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <Stack gap={2} direction={"row"} flexWrap={"wrap"}>
          <GroupedBooks title="Solo Riders" books={books} />
          {groups.map((g) => (
            <ViewCard_Group key={"grouped" + g.id} id={g.id} />
          ))}
        </Stack>
      </Stack>
    </Container>
  );
}
