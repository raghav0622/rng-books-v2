"use client";

import { useFYState } from "@/core/api/state";
import { Stack } from "@mui/material";
import { ViewCard_Group } from "./_GroupCard";

export const GroupSection = () => {
  const { groups: payload } = useFYState();

  const groups = payload.filter((g) => g.group === null);

  if (groups.length > 0)
    return (
      <Stack gap={2} direction={"row"} flexWrap={"wrap"} width="100%">
        {groups.map((g) => (
          <ViewCard_Group id={g.id} key={g.id + "group-section"} />
        ))}
      </Stack>
    );

  return null;
};
