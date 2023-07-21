"use client";

import { Container, Stack } from "@mui/material";
import { GroupedBooks } from "../api/book";
import { CapitalSummary } from "../api/capital";
import { ViewCard_Group } from "../api/group";
import { useFYState } from "../api/state";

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
