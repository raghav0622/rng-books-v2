import { Card, CardContent, Stack, Typography } from "@mui/material";
import { Book } from "../_schema";
import { BookWatchCard } from "./_BookWatchCard";

export const GroupedBooks: React.FC<{ books: Book[]; title: string }> = ({
  books,
  title,
}) => {
  return (
    <Card
      sx={{
        borderColor: "primary.light",
        borderWidth: "0.5px",
        flex: "1 1 auto",
        borderStyle: "solid",
        maxWidth: "100%",
      }}
    >
      <CardContent>
        <Stack gap={2}>
          <Typography variant="h6" noWrap>
            {title}
          </Typography>

          {books.length > 0 ? (
            <Stack direction="row" flexWrap="wrap" maxWidth="100%" gap={2}>
              {books.map((book) => {
                return <BookWatchCard book={book} key={"title-" + book.id} />;
              })}
            </Stack>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
};
