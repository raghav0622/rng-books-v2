"use client";

import { PageHeader } from "@/components";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, statementWatch, useFYWatch } from "@/core";
import { GroupStatements, Statement, capitalBlock } from "@/core/report/Statement";
import type { StatementItem } from "@/core/report/statementGroups";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { capitalSteps, statementSides } from "@/core/report/statementSides";
import { heading } from "@/core/theme/theme";
import { CalendarMonthOutlined, FactCheckOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { pageRoom } from "@/core/layout/constants";
import { Box, Stack, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { ReactNode, useMemo, useRef } from "react";
import { openingBlock } from "./CapitalOpening";

const Title = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ ...heading, fontSize: { xs: 24, md: 28 }, pl: 0.5 }}>
    {children}
  </Typography>
);

export default function StatementsPage() {
  const fy = useFYWatch();
  const { groups, capitalBackForward: opening = 0, capitalCarryFoward: capital = 0 } = fy;
  const capitalStatement = useRef<HTMLDivElement>(null);

  const page = useMemo(() => {
    const oneLine = (type: "Account" | "Ledger", root: string) => groups.filter((group) => group.type === type && !!group.summarize && group.id !== root);
    const account = statementSides({
      watch: statementWatch(groups, CAPITAL_ACCOUNT_GROUP_ID) as StatementItem[],
      extra: [{ name: "Opening capital", balance: opening }],
      forward: { more: "Trf. to Balance Sheet", less: "Trf. to Balance Sheet (deficit)" },
    });
    return {
      sheet: statementSides({
        watch: statementWatch(groups, BALANCE_SHEET_GROUP_ID) as StatementItem[],
        extra: [{ name: "Capital A/c", balance: -capital }],
        forward: { more: "Surplus", less: "Short" },
      }),
      account,
      accountGroups: oneLine("Account", BALANCE_SHEET_GROUP_ID),
      ledgerGroups: oneLine("Ledger", CAPITAL_ACCOUNT_GROUP_ID),
      capitalNow: capital ? capitalBlock(capital, capitalSteps(opening, account), () => capitalStatement.current?.scrollIntoView({ behavior: "smooth", block: "start" })) : null,
      capitalThen: openingBlock(opening),
    };
  }, [groups, opening, capital]);

  const { sheet, account, capitalNow, capitalThen } = page;

  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
        <PageHeader title="Statements" subtitle="Balance Sheet and Capital A/c" />
        <Stack gap={{ xs: 1, md: 1.25 }}>
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: { xs: 40, md: 0 } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}><Title>Balance Sheet</Title></Box>
            {/* On a wide screen these are in the menu at the side. */}
            {[
              ["monthly", "Monthly", <CalendarMonthOutlined key="icon" />] as const,
              ["check", "Check books", <FactCheckOutlined key="icon" />] as const,
            ].map(([page, label, icon]) => (
              <Button key={page} component={Link} href={`/company/${fy.id}/${page}`} size="small" variant="outlined" startIcon={icon} sx={{ display: { md: "none" }, flexShrink: 0, px: 1.25 }}>
                {label}
              </Button>
            ))}
          </Stack>
          <Statement
            left={{ title: "Liabilities", dc: "Cr", half: sheet.dr, first: capital > 0 ? capitalNow : null }}
            right={{ title: "Assets", dc: "Dr", half: sheet.cr, first: capital < 0 ? capitalNow : null }}
            total={sheet.total}
          />
          <GroupStatements groups={page.accountGroups} kind="account" />

          <Box ref={capitalStatement} sx={{ mt: { xs: 1.5, md: 2 }, scrollMarginTop: 76 }}>
            <Title>Capital A/c</Title>
          </Box>
          <Statement
            left={{ title: "Drawings and losses", dc: "Dr", half: account.dr, first: opening < 0 ? capitalThen : null }}
            right={{ title: "Capital and income", dc: "Cr", half: account.cr, first: opening >= 0 ? capitalThen : null }}
            total={account.total}
          />
          <GroupStatements groups={page.ledgerGroups} kind="ledger" />
        </Stack>
      </Box>
    </StatementPreviewProvider>
  );
}
