"use client";

import { GroupedBooks, useBookDataAPI } from "@/core/api/book";
import { Container, Stack } from "@mui/material";
import { useFYState } from "../api/state";

export default function FYDashboardPage() {
  const { groups } = useFYState();
  const { primaryAccounts } = useBookDataAPI();
  const primaryGroups = groups.filter((g) => !g.group);
  return (
    <Container maxWidth="xl" sx={{ my: 2 }}>
      <Stack gap={2}>
        <GroupedBooks books={primaryAccounts} title="Primary Accounts" />
        {/* {primaryGroups.map((g) => (
          <ViewCard_Group key={"grouped" + g.id} id={g.id} />
        ))} */}
      </Stack>
    </Container>
  );
}
