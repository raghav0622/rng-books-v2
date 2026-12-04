"use client";

import {
  DisplayGroups,
  countBooks,
  rootGroups,
  useFYWatch,
} from "@/core";
import { Box, Container, Stack, Typography } from "@mui/material";

export default function AccountsPage() {
  const fy = useFYWatch();
  const groups = rootGroups(fy.groups.filter((g) => g.type === "Account"));
  const hasBooks = groups.some((group) => countBooks(group) > 0);

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Stack spacing={0.5} sx={{ mb: 3 }}>
        <Typography variant="h4">Accounts</Typography>
        <Typography color="text.secondary">
          Cash, bank, and other account books for {fy.name}.
        </Typography>
      </Stack>
      {hasBooks ? (
        <DisplayGroups watch={groups} />
      ) : (
        <Box
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            bgcolor: "background.paper",
            px: 3,
            py: 6,
            textAlign: "center",
          }}
        >
          <Typography variant="h6">No accounts yet</Typography>
          <Typography color="text.secondary">
            Add a custom group under Balance Sheet, then an account (Shift + A).
          </Typography>
        </Box>
      )}
    </Container>
  );
}
