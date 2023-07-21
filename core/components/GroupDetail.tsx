import { useGroupAPI } from "@/core/api/group";
import { currency, logicalRender } from "@/schema-utils";
import { Box, Typography } from "@mui/material";

export const GroupDetailTable: React.FC<{
  groupId: string;
}> = ({ groupId }) => {
  const { getGroupData } = useGroupAPI();
  const group = getGroupData(groupId);
  const watch = group.watch;

  return logicalRender(
    !!group && watch.length > 0,
    <>
      <Box
        component="table"
        sx={{
          // flexGrow: 1,
          width: "100%",
          borderSpacing: 0,
          "& > tbody > tr": {
            // "&:nth-child(odd)": { background: "rgba(0,0,0,0.05)" },
            // "&:last-child": { fontWeight: 600 },
          },
          "& th": {},
          "& th, & td": {
            p: 0,
            fontSize: "0.25rem",
          },
        }}
      >
        {watch.map((entry) => (
          <tr key={"group-detail" + entry.id}>
            <td>
              <Typography>{entry.name}</Typography>
            </td>
            <td align="right">
              <Typography>{currency(entry.balance, true)}</Typography>
            </td>
          </tr>
        ))}
      </Box>
    </>
  );
};
