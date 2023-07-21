"use client";

import { GroupedBooks, useBookDataAPI } from "@/core/api/book";
import { Container, Stack } from "@mui/material";
import { ViewCard_Group } from "../api/group";
import { useFYState } from "../api/state";

export default function WallPage() {
  const { groups } = useFYState();
  const { soloBooks } = useBookDataAPI();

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
