import { createWatch } from "@/core/common";
import { useFYState } from "@/core/state";
import { Card, CardContent, CardHeader, Grid } from "@mui/material";
import { BookWatchCard } from "./_Watch_Book";

export const SoloBookSection = () => {
  const { books: payload } = useFYState();
  const books = payload.filter((b) => b.group === null);

  return books.length > 0 ? (
    <Card sx={{ border: 1, borderColor: "primary.main" }}>
      <CardHeader title={"Solo Riders"} />
      <CardContent>
        <Grid container spacing={2}>
          {books.map((book) => {
            return (
              <Grid
                item
                xs={12}
                md={3}
                lg={3}
                key={"solo-book-info-" + book.id}
              >
                <BookWatchCard watch={createWatch(book)} />
              </Grid>
            );
          })}
        </Grid>
      </CardContent>
    </Card>
  ) : null;
};
