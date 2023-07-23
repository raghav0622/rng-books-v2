"use client";

import { Container, Stack } from "@mui/material";
import { sortBy } from "lodash";
import { useAccountData, useFYState } from "../api";
import { WatchCard } from "../components";

export default function WallPage() {
  const { books } = useFYState();
  const { accounts } = useAccountData();
  const sortedBooks = sortBy(
    books,
    "type",
    "group",
    "capital",
    "subcategory",
    "name"
  );
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack flexDirection={"row"} flexWrap={"wrap"} gap={2}>
        {sortedBooks.map((g) => (
          <>
            <WatchCard watch={g} />
          </>
        ))}
      </Stack>
    </Container>
  );
}
