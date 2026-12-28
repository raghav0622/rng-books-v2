"use client";

import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { BooksTable } from "@/core/book/BooksTable";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { EmptyState, PageHeader } from "@/components";
import { useFYWatch } from "@/core/state";
import { countBooks, rootGroups } from "@/core/group/_schema";
import { AccountBalanceWalletOutlined, SwapHorizOutlined } from "@mui/icons-material";
import { Button, Container } from "@mui/material";
import Link from "@/core/navigation/Link";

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
        <BooksTable
          kind="account"
          roots={groups}
          actions={
            <Button component={Link} href={`/company/${fy.id}/accounts/transfers`} size="small" variant="outlined" startIcon={<SwapHorizOutlined />} sx={{ minHeight: { xs: 38, md: 36 }, flexShrink: 0 }}>
              Account to account
            </Button>
          }
        />
      ) : (
        <EmptyState icon={<AccountBalanceWalletOutlined />} title="No accounts yet">
          Add a custom group under Balance Sheet, then an account<KeyboardOnly>{" (Shift + A)"}</KeyboardOnly>.
        </EmptyState>
      )}
    </Container>
    </StatementPreviewProvider>
  );
}
