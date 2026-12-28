"use client";

import { BooksWall } from "@/core/book/BooksWall";
import { NoBooks } from "@/core/book/NoBooks";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { PageHeader } from "@/components";
import { countBooks, rootGroups, useFYWatch } from "@/core";
import { Box } from "@/components/ui";
import { pageRoom } from "@/core/layout/constants";

export default function LedgersPage() {
  const fy = useFYWatch();
  const groups = rootGroups(fy.groups.filter((g) => g.type === "Ledger"));
  const hasBooks = groups.some((group) => countBooks(group) > 0);

  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
      <PageHeader
        title="Ledgers"
        subtitle={`${fy.ledgers.length} capital and party ledgers`}
      />
      {hasBooks ? (
        <BooksWall kind="ledger" roots={groups} />
      ) : (
        <NoBooks kind="ledger" />
      )}
    </Box>
    </StatementPreviewProvider>
  );
}
