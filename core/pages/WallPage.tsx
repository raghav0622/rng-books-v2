"use client";

import { BookWatchCard } from "@/core/book";
import { Container, Stack } from "@mui/material";
import { useFYState } from "../state";

export default function WallPage() {
  const { books } = useFYState();
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack direction={"row"} gap={2} flexWrap={"wrap"}>
        {books.map((b) => {
          return <BookWatchCard book={b} key={"book-wall" + b.id} />;
        })}
      </Stack>
    </Container>
  );
}
