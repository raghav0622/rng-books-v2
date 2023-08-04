"use client";

import { currency, logicalRender } from "@/schema-utils";
import {
  Card,
  CardActions,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import * as React from "react";
import { AccountCard } from "../../account";
import { LedgerCard } from "../../ledger";
import { useGroupAPI } from "../_api";
import { GroupCard } from "./GroupCard";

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
      }}
    >
      <CardContent>
        <Stack gap={1} direction="row">
          <Typography variant="h6" noWrap textAlign={"left"}>
            {group.name}
          </Typography>
          <Chip label={currency(group.balance, true)} />
        </Stack>
        <CardActions sx={{ display: "flex" }}>
          {/* <AccountToolbar account={group} /> */}
        </CardActions>
        {logicalRender(
          group.watch.length > 0,
          <Stack direction="row" gap={2}>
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
      </CardContent>
    </Card>
  );
};
