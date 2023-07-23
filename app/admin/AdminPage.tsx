"use client";
import { useCompanyList } from "@/core/api";
import { CompanyCard, useCreateCompanyModal } from "@/core/components";
import DasboardContent from "@/layout/DashboardContent";
import { Button, Container, Stack, Toolbar } from "@mui/material";

export default function AdminDashboardPage() {
  const { open, content } = useCreateCompanyModal();

  const compaines = useCompanyList();

  return (
    <DasboardContent>
      <Toolbar>
        <Button onClick={open}>Create Company</Button>
        {content}
      </Toolbar>
      <Container maxWidth="xl" sx={{ my: 2 }}>
        {compaines.length > 0 ? (
          <Stack spacing={2}>
            {compaines.map((c) => (
              <CompanyCard company={c} key={"company-" + c.id} />
            ))}
          </Stack>
        ) : null}
      </Container>
    </DasboardContent>
  );
}
