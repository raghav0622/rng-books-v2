import { Card, CardHeader, Stack } from "@mui/material";
import { Book } from "../_schema";
import { BookWatchCard } from "./_BookWatchCard";

export const GroupedBooks: React.FC<{ books: Book[]; title: string }> = ({
  books,
  title,
}) => {
  return (
    <Card
      sx={{
        maxWidth: "100%",
        border: 1,
        p: 2,
        gap: 2,
        display: "flex",
        flexDirection: "column",
        borderColor: "primary.main",
        flex: "1 0 auto",
      }}
    >
      <CardHeader sx={{ p: 0 }} title={title} />

      {books.length > 0 ? (
        <Stack direction="row" flexWrap="wrap" maxWidth="100%" gap={2}>
          {books.map((book) => {
            return <BookWatchCard book={book} key={"title-" + book.id} />;
          })}
        </Stack>
      ) : null}
    </Card>
  );
};
