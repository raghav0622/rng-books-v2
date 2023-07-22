"use client";

import { Container, Stack } from "@mui/material";
import { useAccountData, useFYState } from "../api";
import { GroupedBooks, ViewCard_Group } from "../components";

export default function WallPage() {
  const { groups } = useFYState();
  const { soloBooks } = useAccountData();

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack flexDirection={"row"} flexWrap={"wrap"} gap={2}>
        <GroupedBooks books={soloBooks} title="Solo Riders" />

        {groups.map((g) => (
          <ViewCard_Group key={"grouped" + g.id} id={g.id} />
        ))}
      </Stack>
    </Container>
  );
}
