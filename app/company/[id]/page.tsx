"use client";

import { PageHeader } from "@/components";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  statementWatch,
  useFYWatch,
} from "@/core";
import { ReportTable } from "@/core/report/ReportTableOld";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { CalendarMonthOutlined, FactCheckOutlined, PeopleAltOutlined } from "@mui/icons-material";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import Link from "@/core/navigation/Link";
import { ReactNode } from "react";
import { CapitalOpeningEditor } from "./CapitalOpening";

function SectionTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <Stack direction="row" alignItems="baseline" spacing={1.25} sx={{ mt: 1, px: 0.25 }}>
      <Typography sx={{ fontWeight: 800, fontSize: { xs: 17, md: 19 }, letterSpacing: -0.4 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" noWrap>
        {hint}
      </Typography>
    </Stack>
  );
}

/** Small group statements sit two to a row on wide screens. */
const gridSx = {
  display: "grid",
  gap: { xs: 1.5, md: 2 },
  gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
  alignItems: "start",
} as const;

export default function DashboardPage() {
  const fy = useFYWatch();

  const balanceSheetGroups = fy.groups.filter(
    (g) => g.type === "Account" && !!g.summarize && g.id !== BALANCE_SHEET_GROUP_ID
  );
  const capitalGroups = fy.groups.filter(
    (g) => g.type === "Ledger" && !!g.summarize && g.id !== CAPITAL_ACCOUNT_GROUP_ID
  );

  return (
    <StatementPreviewProvider>
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader eyebrow={"FY " + fy.name} title="Statements" subtitle="Balance sheet and capital account" />
      {/* Desktop has this in the sidebar. */}
      <Stack direction="row" spacing={1} sx={{ display: { md: "none" }, mb: 1, overflowX: "auto", "& > *": { flexShrink: 0 } }}>
        <Button component={Link} href={`/company/${fy.id}/monthly`} size="small" variant="outlined" startIcon={<CalendarMonthOutlined />}>
          Monthly
        </Button>
        <Button component={Link} href={`/company/${fy.id}/parties`} size="small" variant="outlined" startIcon={<PeopleAltOutlined />}>
          Parties
        </Button>
        <Button component={Link} href={`/company/${fy.id}/check`} size="small" variant="outlined" startIcon={<FactCheckOutlined />}>
          Check books
        </Button>
      </Stack>

      <Stack gap={{ xs: 1, md: 2 }}>
        <SectionTitle title="Balance Sheet" hint="Assets and liabilities" />
        <ReportTable
          drDescription="Liabilities · Cr"
          crDescription="Assets · Dr"
          crForwardLabel="Surplus"
          drForwardLabel="Short"
          fy={fy}
          id="balance-sheet"
          title="Balance Sheet"
          hideTitle
          watch={statementWatch(fy.groups, BALANCE_SHEET_GROUP_ID)}
          additionalTransactions={[
            { name: "Capital A/c", balance: -fy.capitalCarryFoward, bold: true },
          ]}
          totals
        />
        <Box sx={gridSx}>
        {balanceSheetGroups.map((group) => (
          <ReportTable
            key={"balancesheet-group-" + group.id}
            drDescription="Liabilities · Cr"
            crDescription="Assets · Dr"
            crForwardLabel="Trf. To Balance Sheet"
            drForwardLabel="Trf. To Balance Sheet"
            netFooter="account"
            fy={fy}
            id={"balance-sheet-group-" + group.id}
            title={group.name}
            watch={[group]}
            forceGroupsToBooks
            totals
          />
        ))}
        </Box>

        <SectionTitle title="Capital A/c" hint="Opening, drawings and transfers" />
        <CapitalOpeningEditor />
        <ReportTable
          drDescription="Dr · Drawings & losses"
          crDescription="Cr · Capital & income"
          crForwardLabel="Trf. To Balance Sheet"
          drForwardLabel="Trf. To Balance Sheet (deficit)"
          fy={fy}
          id="capital-account"
          title="Capital A/c"
          hideTitle
          watch={statementWatch(fy.groups, CAPITAL_ACCOUNT_GROUP_ID)}
          additionalTransactions={[
            { name: "Opening capital", balance: fy.capitalBackForward, bold: true },
          ]}
          totals
        />
        <Box sx={gridSx}>
        {capitalGroups.map((group) => (
          <ReportTable
            key={"capital-group-" + group.id}
            drDescription="Dr · Drawings & losses"
            crDescription="Cr · Capital & income"
            crForwardLabel="Trf. To Capital Account"
            drForwardLabel="Trf. To Capital Account"
            netFooter="ledger"
            fy={fy}
            id={"capital-group-" + group.id}
            title={group.name}
            forceGroupsToBooks
            watch={[group]}
            totals
          />
        ))}
        </Box>
      </Stack>
    </Container>
    </StatementPreviewProvider>
  );
}
