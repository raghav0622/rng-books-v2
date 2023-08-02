"use client";

import { logicalRender } from "@/schema-utils";
import { Box, Card, Grid, Stack, Typography } from "@mui/material";
import React, { useMemo } from "react";
import { WatchBookOrGroup, useGroupAPI, watchToBooks } from "../api";
import { SoloReportingTable, ViewTransaction } from "./SoloReportingTable";

export const ReportingTransactionTable: React.FC<{
  id: string;
  watch: WatchBookOrGroup[];
  action?: React.ReactNode;
  additionalTransactions?: ViewTransaction[];
  crDescription?: string;
  drDescription?: string;
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
  watchUpdater?: (watch: WatchBookOrGroup) => WatchBookOrGroup;
  forceBoth?: boolean;
}> = ({
  id,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  action = null,
  watchUpdater,
  crDescription = "Particulars (CR)",
  drDescription = "Particulars (DR)",
  forceBoth,
}) => {
  const { getGroupData } = useGroupAPI();

  const watch = useMemo(() => {
    const watchPayload: WatchBookOrGroup[] = watchToBooks(
      payload,
      getGroupData
    );

    if (watchUpdater) {
      return watchPayload.map((w) => watchUpdater(w));
    } else {
      return watchPayload;
    }
  }, [payload, watchUpdater]);

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = watch.filter((w) => w.balance > 0);

  const debitWatch = watch.filter((w) => w.balance < 0);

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

  const drtTransCount = debitWatch.length + additionalDRTransactions.length;
  const crTransCount = creditWatch.length + additionalCRTransactions.length;

  const renderBoth = crTransCount !== 0 && drtTransCount !== 0;

  const renderDROnly = drtTransCount !== 0;
  const renderCROnly = crTransCount !== 0;

  if (drtTransCount === 0 && crTransCount === 0) {
    return null;
  }

  if (renderBoth || forceBoth) {
    const crTransCount =
      lastCrTransLen + creditWatch.length + additionalCRTransactions.length;
    const drtTransCount =
      lastDrTransLen + debitWatch.length + additionalDRTransactions.length;

    return (
      <>
        <Grid item xs={12}>
          <Card
            sx={{ p: 2, boxShadow: 0, border: 1, borderColor: "primary.main" }}
          >
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <Stack
                  direction="row"
                  gap={2}
                  alignItems="center"
                  justifyContent="center"
                  width="100%"
                >
                  <Typography
                    variant="h6"
                    fontWeight={700}
                    textAlign={"center"}
                  >
                    {title}
                  </Typography>
                  {action}
                </Stack>
              </Grid>
              <Grid item xs={12} lg={6}>
                <Box sx={{ display: "flex", flexGrow: 1, height: "100%" }}>
                  <SoloReportingTable
                    id={id + "dr-table"}
                    watch={debitWatch}
                    renderGrowth={drtTransCount < crTransCount}
                    additionalTransactions={additionalDRTransactions}
                    lastTransaction={drLastTransaction}
                    description={drDescription}
                  />
                </Box>
              </Grid>
              <Grid item xs={12} lg={6}>
                <Box sx={{ display: "flex", flexGrow: 1, height: "100%" }}>
                  <SoloReportingTable
                    id={id + "cr-table"}
                    renderGrowth={drtTransCount > crTransCount}
                    watch={creditWatch}
                    additionalTransactions={additionalCRTransactions}
                    lastTransaction={crLastTransaction}
                    description={crDescription}
                  />
                </Box>
              </Grid>
            </Grid>
          </Card>
        </Grid>
      </>
    );
  } else
    return (
      <>
        {logicalRender(
          !renderCROnly,
          <Grid item xs={12} lg={6}>
            <Box sx={{ display: "flex", flexGrow: 1, height: "100%" }}>
              <SoloReportingTable
                card
                id={id + "dr-table"}
                watch={debitWatch}
                renderGrowth={true}
                additionalTransactions={additionalDRTransactions}
                title={title}
                description={drDescription}
              />
            </Box>
          </Grid>
        )}
        {logicalRender(
          !renderDROnly,
          <Grid item xs={12} lg={6}>
            <Box sx={{ display: "flex", flexGrow: 1, height: "100%" }}>
              <SoloReportingTable
                card
                id={id + "cr-table"}
                renderGrowth={true}
                watch={creditWatch}
                additionalTransactions={additionalCRTransactions}
                title={title}
                description={crDescription}
              />
            </Box>
          </Grid>
        )}
      </>
    );
};

export const ViewCapitalAccountTable = () => {};
