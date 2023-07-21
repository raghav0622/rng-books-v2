import { WatchBookOrGroup } from "@/core/common";
import { currency } from "@/schema-utils";
import { Box, Typography } from "@mui/material";

export type ViewTransaction = {
  name: string;
  balance?: number;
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

export const SoloReportingTable: React.FC<{
  transactions: Array<ViewTransaction>;
}> = ({ transactions }) => {
  const total = transactions.reduce(
    (prev, elem) => (elem.balance || 0) + prev,
    0
  );
  return (
    <>
      <Box
        component="table"
        sx={{
          flexGrow: 1,
          width: "100%",
          borderSpacing: 0,
          border: 1,
          borderCollapse: "collapse",
          borderColor: "divider",

          "& > tbody > tr": {
            "&:nth-child(odd)": { background: "rgba(0,0,0,0.05)" },
            "&:last-child": { fontWeight: 600 },
          },
          "& th": {
            fontSize: "80%",
            fontStyle: "italic",
          },
          "& th, & td": {
            border: 1,
            py: 0.5,
            px: 1,
            borderCollapse: "collapse",
            borderColor: "divider",
          },
        }}
      >
        <thead>
          <tr>
            <th>Particular</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((row) => (
            <tr key={row.name}>
              {row.balance !== undefined ? (
                <>
                  <td>
                    <Typography fontWeight={row.bold ? 800 : 400}>
                      {row.name}
                    </Typography>
                  </td>
                  <td align="right">
                    <Typography fontWeight={row.bold ? 800 : 400}>
                      {currency(row.balance, true)}
                    </Typography>
                  </td>
                </>
              ) : (
                <>
                  <td>
                    <Typography>&nbsp;</Typography>
                  </td>
                  <td>
                    <Typography>&nbsp;</Typography>
                  </td>
                </>
              )}
            </tr>
          ))}

          <tr>
            <td>
              <>Total</>
            </td>
            <td align="right">{currency(total, true)}</td>
          </tr>
        </tbody>
      </Box>
    </>
  );
};
