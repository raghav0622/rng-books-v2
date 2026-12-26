import { currency, logicalRender } from "@/schema-utils";
import { Box, ButtonBase, Card, Grid, Stack, Typography } from "@mui/material";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import React from "react";
import { AccountBook } from "../account";
import { FY } from "../fy";
import { Group } from "../group";
import { LedgerBook } from "../ledger";
import { WatchBookOrGroup } from "../report-pdf";
import { useFYWatch } from "../state";
import { useStatementPreview } from "./StatementPreview";
import { StatementSection, groupedSide, sectionLines, sectionRowCount } from "./statementGroups";
import { BookKind, balanceColor, money } from "../utils/drcr";
import { Book } from "../voucher";

export const watchToBooks = (
  payload: WatchBookOrGroup[],
  getGroupData: (id: string) => Group,
  force?: boolean
) => {
  const result = [] as WatchBookOrGroup[];

  if (!!!payload) {
    return [];
  }
  payload.forEach((w) => {
    if (w.recordType !== "group") {
      result.push(w);
    } else {
      if (force || !w.summarize) {
        const nested = watchToBooks(
          (w.watch ?? []) as WatchBookOrGroup[],
          getGroupData,
          force
        );
        result.push(...nested);
      } else {
        result.push(w);
      }
    }
  });
  return result;
};

export type ViewTransaction = {
  name: string;
  balance: number;
  bold?: boolean;
};

export const CreateViewTransactions = (
  watch: WatchBookOrGroup[]
): ViewTransaction[] => {
  return watch.map((w) => {
    return {
      name: w.name,
      balance: w.balance,
    };
  });
};

/** Desktop: a statement row. Phone: a small card, name on top and balance in the footer. */
const rowSx = (bold: boolean, clickable: boolean) => ({
  display: "flex",
  flexDirection: { xs: "column" as const, sm: "row" as const },
  alignItems: { xs: "stretch", sm: "baseline" },
  justifyContent: "space-between",
  gap: { xs: 0.25, sm: 1 },
  width: "100%",
  minWidth: 0,
  textAlign: "left" as const,
  px: { xs: 0.75, sm: 0.75 },
  py: { xs: 0.6, sm: 0.7 },
  borderRadius: { xs: 2, sm: 1 },
  border: { xs: "1px solid #E4E4E7", sm: "none" },
  borderBottom: { xs: "1px solid #E4E4E7", sm: "1px solid #F0F0F2" },
  bgcolor: { xs: bold ? "#FAFAFA" : "#fff", sm: "transparent" },
  transition: "background-color .12s",
  cursor: clickable ? "pointer" : "default",
  "&:hover": clickable ? { bgcolor: "#F4F4F5" } : undefined,
  "&:hover .row-name": clickable ? { textDecoration: { sm: "underline" }, textUnderlineOffset: "3px" } : undefined,
  ...(bold ? { "& .row-name": { fontWeight: 700 } } : {}),
});

/** `muted`: a book inside a group heading; its amount is a little lighter so the group subtotal leads. */
const EntryBody: React.FC<{ name: string; balance: number; bold: boolean; muted?: boolean }> = ({
  name,
  balance,
  bold,
  muted,
}) => (
  <>
    <Typography
      className="row-name"
      sx={{
        flexGrow: 1,
        minWidth: 0,
        pr: { xs: 0, sm: 1 },
        fontSize: { xs: 13, sm: 13.5 },
        color: "text.primary",
        overflowWrap: "anywhere",
        lineHeight: 1.35,
        textDecorationColor: "#A1A1AA",
        display: { xs: "-webkit-box", sm: "block" },
        WebkitLineClamp: { xs: 2, sm: "unset" },
        WebkitBoxOrient: "vertical",
        overflow: { xs: "hidden", sm: "visible" },
      }}
      fontWeight={500}
    >
      {name}
    </Typography>
    <Typography
      sx={{
        flexShrink: 0,
        whiteSpace: "nowrap",
        textAlign: { xs: "left", sm: "right" },
        fontSize: { xs: 13, sm: 13.5 },
        fontWeight: bold ? 700 : 600,
        color: balance >= 0 ? "success.main" : "error.main",
        opacity: muted ? 0.8 : 1,
        fontVariantNumeric: "tabular-nums",
        pt: { xs: 0.3, sm: 0 },
        borderTop: { xs: "1px dashed #E4E4E7", sm: "none" },
      }}
    >
      {currency(balance)}
    </Typography>
  </>
);

/** Group heading inside a statement side: name and its subtotal, quiet grey; opens the group preview. */
const GroupHeading: React.FC<{ group: Group; total: number }> = ({ group, total }) => {
  const openPreview = useStatementPreview();
  return (
    <ButtonBase
      onClick={openPreview ? () => openPreview({ type: "group", id: group.id }) : undefined}
      disabled={!openPreview}
      sx={{
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        alignItems: { xs: "flex-start", sm: "baseline" },
        justifyContent: "space-between",
        gap: { xs: 0, sm: 1 },
        width: "100%",
        minWidth: 0,
        textAlign: "left",
        px: 0.75,
        pt: { xs: 0.75, sm: 1.1 },
        pb: { xs: 0.25, sm: 0.4 },
        borderRadius: 1,
        "&:hover .group-name": { color: "text.primary" },
      }}
    >
      <Typography
        noWrap
        className="group-name"
        sx={{ minWidth: 0, fontSize: { xs: 12.5, sm: 11.5 }, fontWeight: 700, letterSpacing: { xs: 0, sm: 0.7 }, textTransform: { xs: "none", sm: "uppercase" }, color: "text.secondary" }}
      >
        {group.name}
      </Typography>
      <Typography
        sx={{ flexShrink: 0, whiteSpace: "nowrap", fontSize: { xs: 13, sm: 13.5 }, fontWeight: 800, color: total >= 0 ? "success.main" : "error.main", fontVariantNumeric: "tabular-nums" }}
      >
        {currency(total)}
      </Typography>
    </ButtonBase>
  );
};

const TotalRow: React.FC<{ balance: number }> = ({ balance }) => (
  <Box
    sx={{
      display: "flex",
      alignItems: "baseline",
      gap: 1,
      px: { xs: 0.25, sm: 0.75 },
      pt: { xs: 0.75, sm: 1 },
      pb: { xs: 0.6, sm: 0.9 },
      mt: 0.5,
      borderTop: "1.5px solid #A1A1AA",
      borderBottom: "3px double #A1A1AA",
    }}
  >
    <Typography sx={{ flex: 1, fontSize: { xs: 10.5, sm: 12 }, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>
      Total
    </Typography>
    <Typography sx={{ fontSize: { xs: 13, sm: 14.5 }, fontWeight: 800, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: balance >= 0 ? "success.main" : "error.main" }}>
      {currency(balance)}
    </Typography>
  </Box>
);

const Entry: React.FC<{ entry: WatchBookOrGroup | ViewTransaction; muted?: boolean }> = ({
  entry,
  muted,
}) => {
  const fy = useFYWatch();
  const openPreview = useStatementPreview();
  const router = useRouter();
  const bold = "bold" in entry && !!entry.bold;
  const recordType = (entry as WatchBookOrGroup).recordType;
  const id = (entry as WatchBookOrGroup).id;

  if (recordType === "account-book" || recordType === "ledger-book" || recordType === "group") {
    if (openPreview) {
      return (
        <ButtonBase
          onClick={(event) => {
            // Shift + click opens the book itself instead of the preview.
            if (event.shiftKey && recordType !== "group") {
              router.push(`/company/${fy.id}/${recordType === "account-book" ? "account" : "ledger"}/${id}`);
              return;
            }
            openPreview(
              recordType === "group"
                ? { type: "group", id }
                : { type: "book", id, recordType }
            );
          }}
          sx={rowSx(bold, true)}
        >
          <EntryBody name={entry.name} balance={entry.balance} bold={bold} muted={muted} />
        </ButtonBase>
      );
    }
    if (recordType !== "group") {
      const link =
        recordType === "account-book"
          ? "/company/" + fy.id + "/account/" + (entry as AccountBook).id
          : "/company/" + fy.id + "/ledger/" + (entry as LedgerBook).id;
      return (
        <ButtonBase LinkComponent={Link} href={link} sx={rowSx(bold, true)}>
          <EntryBody name={entry.name} balance={entry.balance} bold={bold} muted={muted} />
        </ButtonBase>
      );
    }
  }
  return (
    <Box sx={rowSx(bold, false)}>
      <EntryBody name={entry.name} balance={entry.balance} bold={bold} muted={muted} />
    </Box>
  );
};

const TitleOrDescription: React.FC<{
  title?: string;
  description?: string;
}> = ({ title, description }) => {
  return (
    <>
      {logicalRender(
        !!title,
        <Typography variant="subtitle1" fontWeight={700}>
          {title}
        </Typography>
      )}
      {logicalRender(
        !!description,
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ px: { xs: 0.5, sm: 0.75 }, pb: 0.75, borderBottom: "1px solid #E4E4E7" }}
        >
          <Typography sx={{ fontSize: { xs: 10, sm: 11.5 }, fontWeight: 700, letterSpacing: { xs: 0.4, sm: 0.8 }, textTransform: "uppercase", color: "text.secondary" }}>
            {description}
          </Typography>
        </Stack>
      )}
    </>
  );
};

export const ReportTableOneSide: React.FC<{
  id: string;
  /** Lines grouped under their groups; used instead of `watch` when given. */
  sections?: StatementSection[];
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  lastTransaction?: ViewTransaction;
  renderGrowth: boolean;
  description?: string;
  totals?: boolean;
}> = ({
  id,
  additionalTransactions,
  sections,
  watch,
  lastTransaction,
  renderGrowth,
  description,
  totals,
}) => {
  const openbalance = lastTransaction?.balance || 0;
  const addTransactions = additionalTransactions || [];
  const transactions: Array<ViewTransaction | WatchBookOrGroup> = [
    ...addTransactions,
    ...watch,
  ];
  const total = transactions.reduce(
    (prev, elem) => elem.balance + prev,
    openbalance
  );

  return (
    <Stack
      sx={{
        height: "100%",
        gap: 0,
      }}
    >
      <TitleOrDescription description={description} />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          gap: { xs: 0.5, sm: 0 },
          py: { xs: 0.75, sm: 0 },
        }}
      >
      {addTransactions.map((row) => (
        <Entry entry={row} key={id + row.name} />
      ))}
      {sections
        ? sections.map((section) =>
            section.type === "line" ? (
              <Entry key={id + section.item.id} entry={section.item} />
            ) : (
              <Box key={id + "g-" + section.group.id} sx={{ display: "flex", flexDirection: "column", gap: { xs: 0.5, sm: 0 } }}>
                <GroupHeading group={section.group} total={section.total} />
                <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 0.5, sm: 0 }, pl: { xs: 0, sm: 1.5 }, pr: { xs: 0, sm: 4 } }}>
                  {section.items.map((item) => (
                    <Entry key={id + item.id} entry={item} muted />
                  ))}
                </Box>
              </Box>
            )
          )
        : watch.map((watch) => {
            return <Entry key={id + watch.id} entry={watch} />;
          })}
      {logicalRender(renderGrowth, <Box sx={{ flexGrow: 1, display: { xs: "none", sm: "block" } }} />)}

      {lastTransaction ? (
        <Entry key={id + "last-transaction"} entry={lastTransaction} />
      ) : null}
      </Box>

      {logicalRender(
        !!totals,
        <TotalRow balance={total} />
      )}
    </Stack>
  );
};

export const ReportTable: React.FC<{
  id: string;
  fy: FY;
  watch: (Book | Group)[];
  additionalTransactions?: ViewTransaction[];
  crDescription?: string;
  drDescription?: string;
  crForwardLabel: string;
  drForwardLabel: string;
  totals?: boolean;
  title: string;
  forceGroupsToBooks?: boolean;
  /** Group statements: no balancing transfer line; the net balance shows in the footer. */
  netFooter?: BookKind;
  /** The page already shows this title above the card. */
  hideTitle?: boolean;
}> = ({
  id,
  hideTitle,
  forceGroupsToBooks,
  netFooter,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  crDescription = "Credit",
  fy,
  drDescription = "Debit",
}) => {
  const getGroupData = (id: string) => {
    const group = fy.groups.filter((g) => g.id === id);

    return group[0] as Group;
  };

  // Each side lists books under their group (heading + subtotal), like a Tally statement.
  const creditSections = groupedSide(payload as WatchBookOrGroup[], "cr", !!forceGroupsToBooks);
  const debitSections = groupedSide(payload as WatchBookOrGroup[], "dr", !!forceGroupsToBooks);

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = sectionLines(creditSections) as WatchBookOrGroup[];

  const debitWatch = sectionLines(debitSections) as WatchBookOrGroup[];

  const crTotal =
    creditWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalCRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const drTotal =
    debitWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalDRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const total = crTotal + drTotal;

  const drLastTransaction: ViewTransaction | undefined =
    !netFooter && total > 0
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    !netFooter && total < 0
      ? {
          name: drForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const lastCrTransLen = crLastTransaction ? 1 : 0;
  const lastDrTransLen = drLastTransaction ? 1 : 0;

  const crTransCount =
    lastCrTransLen + sectionRowCount(creditSections) + additionalCRTransactions.length;
  const drtTransCount =
    lastDrTransLen + sectionRowCount(debitSections) + additionalDRTransactions.length;

  return (
    <Card
      sx={{
        overflow: "hidden",
        borderRadius: 4,
      }}
    >
      <Grid
        container
        columnSpacing={{ xs: 1, md: 3 }}
        rowSpacing={{ xs: 0.75, md: 1 }}
        sx={{
          p: { xs: 1, sm: 1.75 },
        }}
      >
        <Grid item xs={12} sx={{ display: hideTitle ? "none" : undefined }}>
          <Typography sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 15.5 }, letterSpacing: -0.2, px: 0.5 }}>
            {title}
          </Typography>
        </Grid>
        <Grid item xs={6}>
          <ReportTableOneSide
            id={id + "dr-table"}
            watch={debitWatch}
            sections={debitSections}
            renderGrowth={drtTransCount < crTransCount}
            additionalTransactions={additionalDRTransactions}
            lastTransaction={drLastTransaction}
            description={drDescription}
            totals
          />
        </Grid>

        <Grid
          item
          xs={6}
          sx={{ borderLeft: "1px solid #E4E4E7", pl: { xs: "8px !important", md: "24px !important" } }}
        >
          <ReportTableOneSide
            id={id + "cr-table"}
            renderGrowth={drtTransCount > crTransCount}
            watch={creditWatch}
            sections={creditSections}
            additionalTransactions={additionalCRTransactions}
            lastTransaction={crLastTransaction}
            description={crDescription}
            totals
          />
        </Grid>
        {netFooter ? (
          <Grid item xs={12}>
            <Stack
              direction="row"
              alignItems="baseline"
              sx={{ px: { xs: 1.25, sm: 1.5 }, py: 1, borderRadius: 2.5, bgcolor: "#F4F4F5" }}
            >
              <Typography sx={{ flex: 1, fontSize: 12, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>
                Net balance
              </Typography>
              <Typography sx={{ fontSize: 15, fontWeight: 800, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: balanceColor(total) }}>
                {money(total, netFooter)}
              </Typography>
            </Stack>
          </Grid>
        ) : null}
      </Grid>
    </Card>
  );
};
