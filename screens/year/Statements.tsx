"use client";

import { PageHeader } from "@/components";
import { Box, Stack, Typography } from "@/components/ui";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, type Group, statementWatch, useFYWatch } from "@/core";
import { pageRoom } from "@/core/layout/constants";
import { flash } from "@/core/book/flash";
import Link from "@/core/navigation/Link";
import { GroupStatements, Statement, capitalBlock } from "@/core/report/Statement";
import type { StatementItem } from "@/core/report/statementGroups";
import { StatementPreviewProvider } from "@/core/report/StatementPreview";
import { capitalSteps, statementSides } from "@/core/report/statementSides";
import { type TableRow, statementTable } from "@/core/report/statementTable";
import { type StatementPage, StatementTables, TableLine } from "@/core/report/StatementTables";
import { heading } from "@/core/theme/theme";
import { alphabetical } from "@/core/utils/sortOrder";
import { CalendarMonthOutlined, FactCheckOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { type ReactNode, type RefObject, useMemo, useRef } from "react";
import { OpeningLine, openingBlock } from "./CapitalOpening";
import { LookChoice, useStatementsLook } from "./StatementsLook";

/** Other pages of the year; on a wide screen they are in the menu at the side. */
const PAGES = [
  ["monthly", "Monthly", <CalendarMonthOutlined key="icon" />],
  ["check", "Check books", <FactCheckOutlined key="icon" />],
] as const;

type Look = {
  sheet: ReturnType<typeof statementSides>;
  account: ReturnType<typeof statementSides>;
  /** Those that are one line on a statement. */
  groups: { account: Group[]; ledger: Group[] };
  /** Buttons after the first title, and the choice of the look at the end of a line. */
  tools: ReactNode;
  choice: ReactNode;
  /** Where the Capital A/c begins, and the way to it from its line on the Balance Sheet. */
  capitalAt: RefObject<HTMLDivElement>;
  toCapital: () => void;
};

export default function StatementsPage() {
  const fy = useFYWatch();
  const { groups, capitalBackForward: opening = 0, capitalCarryFoward: capital = 0 } = fy;
  const capitalAt = useRef<HTMLDivElement>(null);
  const [look, setLook] = useStatementsLook();

  const page = useMemo(() => {
    const oneLine = (type: Group["type"], root: string) => alphabetical(groups.filter((group) => group.type === type && !!group.summarize && group.id !== root));
    return {
      sheet: statementSides({
        watch: statementWatch(groups, BALANCE_SHEET_GROUP_ID) as StatementItem[],
        extra: [{ name: "Capital A/c", balance: -capital }],
        forward: { more: "Surplus", less: "Short" },
      }),
      account: statementSides({
        watch: statementWatch(groups, CAPITAL_ACCOUNT_GROUP_ID) as StatementItem[],
        extra: [{ name: "Opening capital", balance: opening }],
        forward: { more: "Trf. to Balance Sheet", less: "Trf. to Balance Sheet (deficit)" },
      }),
      groups: { account: oneLine("Account", BALANCE_SHEET_GROUP_ID), ledger: oneLine("Ledger", CAPITAL_ACCOUNT_GROUP_ID) },
      capitalAt,
      toCapital: () => {
        const at = capitalAt.current;
        const line = at?.querySelector('[data-row="forward"]');
        // Beside the Balance Sheet its beginning is in view already: then on to the line with the same figure.
        const beside = !!line && (at?.previousElementSibling as HTMLElement | null)?.offsetTop === at?.offsetTop;
        (beside ? line : at)?.scrollIntoView({ behavior: "smooth", block: beside ? "center" : "start" });
        flash(line);
      },
    };
  }, [groups, opening, capital]);

  const Shown = look === "table" ? AsTable : AsCards;
  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
        <PageHeader title="Statements" subtitle="Balance Sheet and Capital A/c" />
        <Shown
          {...page}
          choice={<LookChoice look={look} onLook={setLook} />}
          tools={PAGES.map(([path, label, icon]) => (
            <Button
              key={path}
              component={Link}
              href={`/company/${fy.id}/${path}`}
              size="small"
              variant="outlined"
              startIcon={icon}
              sx={{ display: { md: "none" }, flexShrink: 0, px: 1, "& .MuiButton-startIcon": { mr: 0.75, "@media (max-width: 379.95px)": { display: "none" } } }}
            >
              {label}
            </Button>
          ))}
        />
      </Box>
    </StatementPreviewProvider>
  );
}

/** Both statements as the report has them. */
function AsTable({ sheet, account, groups, tools, choice, capitalAt, toCapital }: Look) {
  const { locked } = useFYWatch();
  const [first, second] = useMemo((): [StatementPage, StatementPage] => {
    const capital = statementTable(account, "ledger");
    // In books without an opening capital there is still a place to write it.
    const opening: TableRow = { id: "extra", name: "Opening capital", value: 0, kind: "own" };
    if (!locked && !capital.sides.flat().some((row) => row.id === opening.id)) capital.sides[0].unshift(opening);
    return [
      {
        title: "Balance Sheet",
        kind: "account",
        heads: ["Liabilities", "Assets"],
        table: statementTable(sheet, "account"),
        groups: groups.account,
        own: (row) => (row.id === "extra" ? <TableLine row={row} onClick={toCapital} /> : null),
      },
      {
        title: "Capital A/c",
        kind: "ledger",
        heads: ["Cr: capital and income", "Dr: drawings and losses"],
        table: capital,
        groups: groups.ledger,
        own: (row) => (row.id === "extra" ? <OpeningLine row={row} /> : null),
        at: capitalAt,
      },
    ];
  }, [sheet, account, groups, locked, capitalAt, toCapital]);
  return <StatementTables first={first} second={second} tools={tools} choice={choice} />;
}

const Title = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" noWrap sx={{ ...heading, flex: 1, minWidth: 0, fontSize: { xs: 22, md: 28 }, lineHeight: 1.25, pl: 0.5 }}>
    {children}
  </Typography>
);

/** Every group as a block in its colour, its books as small cards in it. */
function AsCards({ sheet, account, groups, tools, choice, capitalAt, toCapital }: Look) {
  const { capitalBackForward: opening = 0, capitalCarryFoward: capital = 0 } = useFYWatch();
  const [now, then] = useMemo(() => [capital ? capitalBlock(capital, capitalSteps(opening, account), toCapital) : null, openingBlock(opening)], [capital, opening, account, toCapital]);
  return (
    <Stack gap={{ xs: 1, md: 1.25 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ minHeight: { xs: 40, md: 0 } }}>
        <Title>Balance Sheet</Title>
        {tools}
        {choice}
      </Stack>
      <Statement
        left={{ title: "Liabilities", dc: "Cr", half: sheet.dr, first: capital > 0 ? now : null }}
        right={{ title: "Assets", dc: "Dr", half: sheet.cr, first: capital < 0 ? now : null }}
        total={sheet.total}
      />
      <GroupStatements groups={groups.account} kind="account" />

      <Box ref={capitalAt} sx={{ mt: { xs: 1.5, md: 2 }, scrollMarginTop: 76 }}>
        <Title>Capital A/c</Title>
      </Box>
      <Statement
        left={{ title: "Capital and income", dc: "Cr", half: account.cr, first: opening >= 0 ? then : null }}
        right={{ title: "Drawings and losses", dc: "Dr", half: account.dr, first: opening < 0 ? then : null }}
        total={account.total}
      />
      <GroupStatements groups={groups.ledger} kind="ledger" />
    </Stack>
  );
}
