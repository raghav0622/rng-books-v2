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
        //@ts-ignore
        const yolo = watchToBooks(w.watch, getGroupData, force);
        result.push(...yolo);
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
          boxShadow: 0,
          border: 1,
          borderColor: entry.balance >= 0 ? "green" : "red",
          textAlign: "left",
          p: 1,
        }}
      >
        <Typography sx={{ flexGrow: 1 }}>{entry.name}</Typography>
        <Typography textAlign="right">{currency(entry.balance)}</Typography>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase
      sx={{
        display: "flex",
        flexDirection: "row",
        boxShadow: 0,
        border: 1,
        borderColor: "#eeeeee",
        textAlign: "left",
        p: 1,
      }}
    >
      <Typography sx={{ flexGrow: 1 }}>{entry.name}</Typography>
      <Typography textAlign="right">{currency(entry.balance)}</Typography>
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
        <Typography variant="h6" textAlign="center">
          {title}
        </Typography>
      )}
      {logicalRender(
        !!description,
        <Typography variant="body2" fontWeight={700} textAlign="center">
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

      {logicalRender(
        !!lastTransaction,
        <Entry
          key={id + "last-transaction"}
          //@ts-ignore
          entry={lastTransaction}
        />
      )}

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
    total === 0
      ? undefined
      : total >= 1
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    total === 0
      ? undefined
      : total <= -1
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
    <Card sx={{ boxShadow: 5, border: 2, borderColor: "primary.main" }}>
      <Grid
        container
        spacing={2}
        sx={{
          p: 2,
        }}
      >
        <Grid item xs={12}>
          <Typography variant="h6" style={{ textAlign: "center" }}>
            {title}
          </Typography>
        </Grid>
        <Grid item xs={12} lg={6}>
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

        <Grid item xs={12} lg={6}>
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
