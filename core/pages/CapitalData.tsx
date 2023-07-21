"use client";

import { Container, Stack } from "@mui/material";
import { useFYState } from "../api";
import { CapitalSummary, GroupedBooks, ViewCard_Group } from "../components";

export default function CapitalData() {
  const { groups, books } = useFYState();
  const capitalGroups = groups.filter((g) => g.capital);
  const capitalBooks = books.filter((b) => b.capital);
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <Stack direction={"row"} gap={2} flexWrap={"wrap"}>
          {capitalGroups.map((g) => {
            return <ViewCard_Group id={g.id} key={"capital" + g.id} />;
          })}
        </Stack>
        <Stack direction={"row"} gap={2} flexWrap={"wrap"}>
          <GroupedBooks title="Capital A/c Books" books={capitalBooks} />
        </Stack>
        <CapitalSummary />
      </Stack>
    </Container>
  );
}
