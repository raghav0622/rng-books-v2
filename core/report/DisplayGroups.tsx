import { currency, fireDateString } from "@/schema-utils";
import {
  Card,
  CardActionArea,
  CardActions,
  CardHeader,
  Divider,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { sortBy } from "lodash";
import Link from "next/link";
import React from "react";
import { AccountBook, useAccountAPI } from "../account";
import { AccountToolbar, LedgerToolbar } from "../book";
import { Group, GroupsWatch } from "../group";
import { LedgerBook, useLedgerAPI } from "../ledger";
import { useFYWatch } from "../state";

const BookCard: React.FC<{ entry: GroupsWatch }> = ({ entry: payload }) => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();
  const fy = useFYWatch();
  const middle =
    payload.recordType === "account-book"
      ? "/account/"
      : payload.recordType === "group"
      ? "/group/"
      : "/ledger/";
  const href = "/company/" + fy.id + middle + payload.id;

  const entry =
    payload.recordType === "account-book"
      ? getAccountState(payload.id)
      : getLedgerState(payload.id);

  return (
    <Card
      sx={{
        height: "100%",
        borderLeft: 4,
        borderLeftColor: entry.balance >= 0 ? "success.main" : "error.main",
      }}
    >
      <CardActionArea LinkComponent={Link} href={href}>
        <CardHeader
          title={entry.name}
          titleTypographyProps={{
            variant: "h6",
          }}
          subheader={
            <>
              <div>{currency(entry.balance, true)}</div>
              {entry.lastTransactionDate !== undefined ? (
                <Typography variant="caption" noWrap color="text.secondary">
                  As on {fireDateString(entry.lastTransactionDate)}
                </Typography>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  No entries yet
                </Typography>
              )}
            </>
          }
          subheaderTypographyProps={{
            color: entry.balance >= 0 ? "success.main" : "error.main",
          }}
        />
      </CardActionArea>
      <CardActions>
        {payload.recordType === "account-book" ? (
          <AccountToolbar account={entry as AccountBook} />
        ) : null}
        {payload.recordType === "ledger-book" ? (
          <LedgerToolbar ledger={entry as LedgerBook} />
        ) : null}
      </CardActions>
    </Card>
  );
};

export const DisplayGroup: React.FC<{
  group: Group;
}> = ({ group }) => {
  const books = sortBy(
    group.watch.filter((entry) => entry.recordType !== "group"),
    "name"
  );
  const children = sortBy(
    group.watch.filter((entry) => entry.recordType === "group"),
    "name"
  ) as Group[];

  if (books.length === 0 && children.length === 0) {
    return null;
  }

  return (
    <Stack
      sx={{
        height: "100%",
        gap: 1.5,
      }}
    >
      <Stack direction="row" alignItems="baseline" justifyContent="space-between">
        <Typography variant="h6">{group.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {currency(group.balance, true)}
        </Typography>
      </Stack>
      <Divider flexItem />
      {books.length > 0 ? (
        <Grid container spacing={2}>
          {books.map((watch) => {
            return (
              <Grid key={watch.id} item xs={6} md={4} lg={3}>
                <BookCard entry={watch} />
              </Grid>
            );
          })}
        </Grid>
      ) : null}
      {children.map((child) => (
        <Stack key={child.id} sx={{ pl: { xs: 0, sm: 2 } }}>
          <DisplayGroup group={child} />
        </Stack>
      ))}
    </Stack>
  );
};

export const DisplayGroups: React.FC<{
  watch: Group[];
}> = ({ watch: payload }) => {
  return (
    <Grid container spacing={6}>
      {payload.map((group) => {
        return (
          <Grid item xs={12} key={group.id}>
            <DisplayGroup group={group} />
          </Grid>
        );
      })}
    </Grid>
  );
};
