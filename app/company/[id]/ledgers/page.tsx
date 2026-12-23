"use client";

import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { BooksTable } from "@/core/book/BooksTable";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { EmptyState, PageHeader } from "@/components";
import { countBooks, rootGroups, useFYWatch } from "@/core";
import { MenuBookOutlined } from "@mui/icons-material";
import { Container } from "@mui/material";

export default function LedgersPage() {
  const fy = useFYWatch();
  const groups = rootGroups(fy.groups.filter((g) => g.type === "Ledger"));
  const hasBooks = groups.some((group) => countBooks(group) > 0);

  return (
    <StatementPreviewProvider>
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Ledgers"
        subtitle={`${fy.ledgers.length} capital and party ledgers`}
      />
      {hasBooks ? (
        <BooksTable kind="ledger" roots={groups} />
      ) : (
        <EmptyState icon={<MenuBookOutlined />} title="No ledgers yet">
          Add a custom group under Capital A/c, then a ledger<KeyboardOnly>{" (Shift + L)"}</KeyboardOnly>.
        </EmptyState>
      )}
    </Container>
    </StatementPreviewProvider>
  );
}
