"use client";

import { BookWatchCard, useBookDataAPI } from "@/core/book";
import { ViewCard_Group } from "@/core/group";
import { logicalRender } from "@/schema-utils";
import { Container, Stack } from "@mui/material";

export default function FYDashboardPage() {
  const { cashBook } = useBookDataAPI();
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack direction={"row"} gap={2} flexWrap={"wrap"} maxWidth={"100%"}>
        <ViewCard_Group id="saving-accounts" />
        <ViewCard_Group id="od-accounts" />
        {
          //@ts-ignore
          logicalRender(!!cashBook, <BookWatchCard book={cashBook} />)
        }
      </Stack>
    </Container>
  );
}
