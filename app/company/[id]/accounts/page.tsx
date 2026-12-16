"use client";

import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { EmptyState, PageHeader } from "@/components";
import { useFYWatch } from "@/core/state";
import { countBooks, rootGroups } from "@/core/group/_schema";
import { DisplayGroups } from "@/core/report/DisplayGroups";
import { AccountBalanceWalletOutlined } from "@mui/icons-material";
import { Container } from "@mui/material";

export default function AccountsPage() {
  const fy = useFYWatch();
  const groups = rootGroups(fy.groups.filter((g) => g.type === "Account"));
  const hasBooks = groups.some((group) => countBooks(group) > 0);

  return (
    <StatementPreviewProvider>
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Accounts"
        subtitle={`${fy.accounts.length} cash, bank and asset books`}
      />
      {hasBooks ? (
        <DisplayGroups watch={groups} split={{ left: "Liabilities · Cr", right: "Assets · Dr", kind: "account" }} />
      ) : (
        <EmptyState icon={<AccountBalanceWalletOutlined />} title="No accounts yet">
          Add a custom group under Balance Sheet, then an account (Shift + A).
        </EmptyState>
      )}
    </Container>
    </StatementPreviewProvider>
  );
}
