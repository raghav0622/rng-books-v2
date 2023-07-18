import { useFYState } from "@/core/state";
import { Grid } from "@mui/material";
import { ViewCard_Group } from "./_GroupCard";

export const GroupSection = () => {
  const { groups: payload } = useFYState();

  const groups = payload.filter((g) => g.group === null);

  if (groups.length > 0)
    return (
      <Grid container spacing={2}>
        {groups.map((g) => (
          <Grid item xs={12} key={g.id + "group-section"}>
            <ViewCard_Group id={g.id} />
          </Grid>
        ))}
      </Grid>
    );

  return null;
};
