"use client";

import { currency, logicalRender } from "@/schema-utils";
import { Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import * as React from "react";
import { AccountCard } from "../../account";
import { LedgerCard } from "../../ledger";
import { useGroupAPI } from "../_api";
import { GroupCard } from "./GroupCard";
import GroupToolbar from "./GroupToolbar";

export const GroupSection: React.FC<{
  group: string;
}> = ({ group: id }) => {
  const { getGroupState } = useGroupAPI();
  const group = getGroupState(id);
  return (
    <Card
      sx={{
        borderColor: "#bbb",
        borderWidth: "0.5px",
        borderStyle: "solid",
        flex: "0 0 auto",
        minWidth: "16rem",
        flexWrap: "wrap",
      }}
    >
      <CardContent>
        <Stack gap={2}>
          <Stack gap={1} direction="row">
            <Typography variant="h6" noWrap textAlign={"left"}>
              {group.name}
            </Typography>
            <Chip label={currency(group.balance, true)} />

            <GroupToolbar group={group} />
          </Stack>
          {logicalRender(
            group.watch.length > 0,
            <Stack direction="row" gap={2} flexWrap="wrap">
              {group.watch.map((watch) => (
                <>
                  {logicalRender(
                    watch.recordType === "account-book",
                    <AccountCard account={watch.id} key={group.id + watch.id} />
                  )}
                  {logicalRender(
                    watch.recordType === "ledger-book",
                    <LedgerCard ledger={watch.id} key={group.id + watch.id} />
                  )}
                  {logicalRender(
                    watch.recordType === "group",
                    <GroupCard group={watch.id} key={group.id + watch.id} />
                  )}
                </>
              ))}
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};
