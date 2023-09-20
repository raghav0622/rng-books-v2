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
    <Card sx={{ border: 2, borderColor: entry.balance >= 0 ? "green" : "red" }}>
      <CardActionArea LinkComponent={Link} href={href}>
        <CardHeader
          title={entry.name}
          titleTypographyProps={{
            variant: "h6",
            sx: { display: "flex", flexDirection: "column" },
          }}
          subheader={
            <>
              <div>{currency(entry.balance, true)}</div>
              {entry.lastTransactionDate !== undefined ? (
                <Typography variant="caption" noWrap>
                  Balance as on {fireDateString(entry.lastTransactionDate)}
                </Typography>
              ) : null}
            </>
          }
          subheaderTypographyProps={{
            color: entry.balance >= 0 ? "green" : "red",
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
  if (group.watch.length === 0) {
    return null;
  }

  return (
    <Stack
      sx={{
        height: "100%",
        gap: 1,
      }}
    >
      <Typography variant="h6" textAlign="center">
        {group.name}
      </Typography>
      <Divider flexItem />
      <Grid container spacing={2}>
        {sortBy(group.watch, "name").map((watch) => {
          if (watch.recordType === "group") return null;

          return (
            <Grid key={watch.id} item xs={6} md={4} lg={3}>
              <BookCard entry={watch} />
            </Grid>
          );
        })}
      </Grid>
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
          <Grid item xs={12} key={"display"}>
            <DisplayGroup group={group} />
          </Grid>
        );
      })}
    </Grid>
  );
};
