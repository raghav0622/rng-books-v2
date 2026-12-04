import { currency, logicalRender } from "@/schema-utils";
import { ButtonBase, Card, Grid, Stack, Typography } from "@mui/material";
import { orderBy } from "lodash";
import Link from "next/link";
import React from "react";
import { AccountBook } from "../account";
import { FY } from "../fy";
import { Group } from "../group";
import { LedgerBook } from "../ledger";
import { WatchBookOrGroup } from "../report-pdf";
import { useFYWatch } from "../state";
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

const Entry: React.FC<{ entry: WatchBookOrGroup | ViewTransaction }> = ({
  entry,
}) => {
  const fy = useFYWatch();
  let link = "#";
  if (
    (entry as WatchBookOrGroup).recordType === "account-book" ||
    (entry as WatchBookOrGroup).recordType === "ledger-book"
  ) {
    if ((entry as WatchBookOrGroup).recordType === "account-book")
      link = "/company/" + fy.id + "/account/" + (entry as AccountBook).id;

    if ((entry as WatchBookOrGroup).recordType === "ledger-book")
      link = "/company/" + fy.id + "/ledger/" + (entry as LedgerBook).id;

    return (
      <ButtonBase
        LinkComponent={Link}
        href={link}
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 1,
          width: "100%",
          border: 1,
          borderColor: "divider",
          borderRadius: 1.5,
          textAlign: "left",
          px: { xs: 1.25, sm: 1.5 },
          py: { xs: 0.875, sm: 1 },
          bgcolor: "background.paper",
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Typography
          sx={{
            flexGrow: 1,
            minWidth: 0,
            pr: 1,
            fontSize: { xs: "0.875rem", sm: "1rem" },
            overflowWrap: "anywhere",
          }}
          fontWeight={"bold" in entry && entry.bold ? 700 : 500}
        >
          {entry.name}
        </Typography>
        <Typography
          textAlign="right"
          fontWeight={700}
          color={entry.balance >= 0 ? "success.main" : "error.main"}
          sx={{
            flexShrink: 0,
            whiteSpace: "nowrap",
            fontSize: { xs: "0.875rem", sm: "1rem" },
          }}
        >
          {currency(entry.balance)}
        </Typography>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase
      sx={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 1,
        width: "100%",
        border: 1,
        borderColor: "divider",
        borderRadius: 1.5,
        textAlign: "left",
        px: { xs: 1.25, sm: 1.5 },
        py: { xs: 0.875, sm: 1 },
        bgcolor:
          "bold" in entry && entry.bold ? "action.hover" : "background.paper",
      }}
    >
      <Typography
        sx={{
          flexGrow: 1,
          minWidth: 0,
          pr: 1,
          fontSize: { xs: "0.875rem", sm: "1rem" },
          overflowWrap: "anywhere",
        }}
        fontWeight={"bold" in entry && entry.bold ? 700 : 500}
      >
        {entry.name}
      </Typography>
      <Typography
        textAlign="right"
        fontWeight={700}
        color={entry.balance >= 0 ? "success.main" : "error.main"}
        sx={{
          flexShrink: 0,
          whiteSpace: "nowrap",
          fontSize: { xs: "0.875rem", sm: "1rem" },
        }}
      >
        {currency(entry.balance)}
      </Typography>
    </ButtonBase>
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
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          {description}
        </Typography>
      )}
    </>
  );
};

export const ReportTableOneSide: React.FC<{
  id: string;
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  lastTransaction?: ViewTransaction;
  renderGrowth: boolean;
  description?: string;
  totals?: boolean;
}> = ({
  id,
  additionalTransactions,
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
        gap: 1,
      }}
    >
      <TitleOrDescription description={description} />
      {addTransactions.map((row) => (
        <Entry entry={row} key={id + row.name} />
      ))}
      {watch.map((watch) => {
        return <Entry key={id + watch.id} entry={watch} />;
      })}
      {logicalRender(renderGrowth, <div style={{ flexGrow: 1 }} />)}

      {lastTransaction ? (
        <Entry key={id + "last-transaction"} entry={lastTransaction} />
      ) : null}

      {logicalRender(
        !!totals,
        <Entry
          entry={{
            name: "Total",
            balance: total,
          }}
        />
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
}> = ({
  id,
  forceGroupsToBooks,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  crDescription = "Particulars - CR",
  fy,
  drDescription = "Particulars - DR",
}) => {
  const getGroupData = (id: string) => {
    const group = fy.groups.filter((g) => g.id === id);

    return group[0] as Group;
  };

  const watchPayload: WatchBookOrGroup[] = watchToBooks(
    payload,
    getGroupData,
    forceGroupsToBooks
  );

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = orderBy(
    watchPayload.filter((w) => w.balance >= 0),
    ["recordType"],
    "desc"
  );

  const debitWatch = orderBy(
    watchPayload.filter((w) => w.balance < 0),
    ["recordType"],
    "desc"
  );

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
    total > 0
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    total < 0
      ? {
          name: drForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const lastCrTransLen = crLastTransaction ? 1 : 0;
  const lastDrTransLen = drLastTransaction ? 1 : 0;

  const crTransCount =
    lastCrTransLen + creditWatch.length + additionalCRTransactions.length;
  const drtTransCount =
    lastDrTransLen + debitWatch.length + additionalDRTransactions.length;

  return (
    <Card
      sx={{
        overflow: "hidden",
        borderRadius: { xs: 2, sm: 2 },
      }}
    >
      <Grid
        container
        spacing={{ xs: 1.5, sm: 2 }}
        sx={{
          p: { xs: 1.5, sm: 2 },
        }}
      >
        <Grid item xs={12}>
          <Typography
            variant="h6"
            sx={{ fontSize: { xs: "1.05rem", sm: "1.25rem" } }}
          >
            {title}
          </Typography>
        </Grid>
        <Grid item xs={12} md={6}>
          <ReportTableOneSide
            id={id + "dr-table"}
            watch={debitWatch}
            renderGrowth={drtTransCount < crTransCount}
            additionalTransactions={additionalDRTransactions}
            lastTransaction={drLastTransaction}
            description={drDescription}
            totals
          />
        </Grid>

        <Grid item xs={12} md={6}>
          <ReportTableOneSide
            id={id + "cr-table"}
            renderGrowth={drtTransCount > crTransCount}
            watch={creditWatch}
            additionalTransactions={additionalCRTransactions}
            lastTransaction={crLastTransaction}
            description={crDescription}
            totals
          />
        </Grid>
      </Grid>
    </Card>
  );
};
