"use client";

import { BooksWall } from "@/core/book/BooksWall";
import { NoBooks } from "@/core/book/NoBooks";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { PageHeader } from "@/components";
import { useFYWatch } from "@/core/state";
import { countBooks, rootGroups } from "@/core/group/_schema";
import { SwapHorizOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { Box } from "@/components/ui";
import { pageRoom } from "@/core/layout/constants";
import Link from "@/core/navigation/Link";

export default function AccountsPage() {
  const fy = useFYWatch();
  const groups = rootGroups(fy.groups.filter((g) => g.type === "Account"));
  const hasBooks = groups.some((group) => countBooks(group) > 0);

  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
      <PageHeader
        title="Accounts"
        subtitle={`${fy.accounts.length} cash, bank and asset books`}
      />
      {hasBooks ? (
        <BooksWall
          kind="account"
          roots={groups}
          actions={
            <Button component={Link} href={`/company/${fy.id}/accounts/transfers`} size="small" variant="outlined" startIcon={<SwapHorizOutlined />} sx={{ minHeight: { xs: 38, md: 36 }, flexShrink: 0 }}>
              Account to account
            </Button>
          }
        />
      ) : (
        <NoBooks kind="account" />
      )}
    </Box>
    </StatementPreviewProvider>
  );
}
