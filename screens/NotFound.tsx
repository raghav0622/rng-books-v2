"use client";

import { EmptyState } from "@/components/PageHeader";
import { Box } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { DashboardLayout } from "@/core/layout";
import { pageRoom } from "@/core/layout/constants";
import { SearchOffOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";

export default function NotFound() {
  return (
    <DashboardLayout>
      <Box sx={pageRoom}>
        <EmptyState
          icon={<SearchOffOutlined />}
          title="There is no page here"
          action={
            <Button component={Link} href="/" variant="contained">
              Open companies
            </Button>
          }
        >
          The address may be cut short or old.
        </EmptyState>
      </Box>
    </DashboardLayout>
  );
}
