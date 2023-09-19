"use client";

import { ShortcutButton } from "@/components/ShortcutButton";
import { useCompanyList, useCreateCompanyModal } from "@/core/api";
import { CompanyCard } from "@/core/components";
import { DashboardLayout } from "@/layout";
import { Container, Stack } from "@mui/material";

export default function UserDashboardPage() {
  const { open: openCreateCompanyModal, content: createCompanyModalContent } =
    useCreateCompanyModal();

  const compaines = useCompanyList();

  return (
    <DashboardLayout
      primaryToolbar={
        <>
          <ShortcutButton
            color="inherit"
            title="Create Company"
            onClick={openCreateCompanyModal}
            shortcut={"shift + n"}
          >
            New Company
          </ShortcutButton>
          {createCompanyModalContent}
        </>
      }
    >
      <Container maxWidth="xl" sx={{ my: 2 }}>
        <Container></Container>
        {compaines.length > 0 ? (
          <Stack spacing={2}>
            {compaines.map((c) => (
              <CompanyCard company={c} key={"company-" + c.id} />
            ))}
          </Stack>
        ) : null}
      </Container>
    </DashboardLayout>
  );
}
