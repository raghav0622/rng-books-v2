"use client";

import { ShortcutButton } from "@/components/ShortcutButton";
import {
  CompanyCard,
  DashboardLayout,
  useCompanyList,
  useCreateCompanyModal,
} from "@/core";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import { Box, Container, Stack, Typography } from "@mui/material";

export default function UserDashboardPage() {
  const { open: openCreateCompanyModal, content: createCompanyModalContent } =
    useCreateCompanyModal();

  const compaines = useCompanyList();

  return (
    <DashboardLayout
      primaryToolbar={
        <>
          <ShortcutButton
            title="Create Company"
            onClick={openCreateCompanyModal}
            shortcut={"shift + n"}
            variant="contained"
            size="small"
          >
            New company
          </ShortcutButton>
          {createCompanyModalContent}
        </>
      }
    >
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Stack spacing={0.5} sx={{ mb: 3 }}>
          <Typography variant="h4">Companies</Typography>
          <Typography color="text.secondary">
            Open a financial year to work in the books.
          </Typography>
        </Stack>
        {compaines.length > 0 ? (
          <Stack spacing={2}>
            {compaines.map((c) => (
              <CompanyCard company={c} key={"company-" + c.id} />
            ))}
          </Stack>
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
            <AddBusinessOutlinedIcon color="primary" sx={{ fontSize: 36 }} />
            <Typography variant="h6" sx={{ mt: 1 }}>
              No companies yet
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Create a company, then add its first financial year.
            </Typography>
            <ShortcutButton
              title="Create Company"
              onClick={openCreateCompanyModal}
              shortcut={"shift + n"}
              variant="contained"
            >
              New company
            </ShortcutButton>
          </Box>
        )}
      </Container>
    </DashboardLayout>
  );
}
