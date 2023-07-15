"use client";

import { BookOrGroupWatchCard } from "@/components/watch/BookOrGroupWatchCard";
import { createWatch } from "@/schema/_baseBook&Group";
import { useFYState } from "@/state";
import { Container, Typography } from "@mui/material";
import Grid2 from "@mui/material/Unstable_Grid2/Grid2";

export default function ComapnyDashboard() {
  const [fy] = useFYState();

  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      {fy.books.length > 0 ? (
        <Grid2 container spacing={2}>
          <Grid2 xs={12} sx={{ borderBottom: 1, borderColor: "divider" }}>
            <Typography variant="h6">Books</Typography>
          </Grid2>
          {fy.books.map((book) => {
            return (
              <Grid2 xs={12} md={3} lg={3} key={"book-info-" + book.id}>
                <BookOrGroupWatchCard watch={createWatch(book)} />
              </Grid2>
            );
          })}
        </Grid2>
      ) : null}
    </Container>
  );
}
