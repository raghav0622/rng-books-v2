"use client";

import { currency } from "@/schema-utils";
import {
  Card,
  CardActions,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import * as React from "react";
import { useGroupAPI } from "../_api";
import GroupToolbar from "./GroupToolbar";

export const GroupCard: React.FC<{
  group: string;
}> = ({ group }) => {
  const { getGroupState } = useGroupAPI();
  const watch = getGroupState(group);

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
        <Stack gap={1}>
          <Typography variant="h6" noWrap textAlign={"center"}>
            {watch.name}
          </Typography>
          <Stack sx={{ p: 1.5, border: 1, borderColor: "divider" }}>
            <Typography variant="subtitle1" noWrap>
              {currency(watch.balance, true)}
            </Typography>
          </Stack>
        </Stack>
      </CardContent>
      <CardActions sx={{ display: "flex" }}>
        <GroupToolbar group={watch} />
      </CardActions>
    </Card>
  );
};
