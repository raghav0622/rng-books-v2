"use client";

import { EmptyState } from "@/components/PageHeader";
import Link from "@/core/navigation/Link";
import { DashboardLayout } from "@/core/layout";
import { Button, Container } from "@mui/material";

export default function NotFound() {
  return (
    <DashboardLayout>
      <Container maxWidth="sm" sx={{ py: { xs: 3, md: 6 } }}>
        <EmptyState
          title="There is no page here"
          action={
            <Button component={Link} href="/" variant="contained">
              Open companies
            </Button>
          }
        >
          The address may be cut short or old.
        </EmptyState>
      </Container>
    </DashboardLayout>
  );
}
