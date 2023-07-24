import { currency } from "@/schema-utils";
import { Box, Typography } from "@mui/material";
import Link from "next/link";
import { WatchBookOrGroup, useFYState } from "../api";

export type ViewTransaction = {
  name: string;
  balance: number;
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
  id: string;
  watch: WatchBookOrGroup[];
  minTransactionCount: number;
  additionalTransactions?: ViewTransaction[];
  lastTransaction: ViewTransaction | undefined;
}> = ({
  id,
  additionalTransactions,
  watch,
  minTransactionCount,
  lastTransaction,
}) => {
  const fy = useFYState();
  const openbalance = lastTransaction?.balance || 0;
  const addTransactions = additionalTransactions || [];

  const transactions: Array<ViewTransaction | WatchBookOrGroup> = [
    ...addTransactions,
    ...watch,
  ];

  const transCount = transactions.length;
  const transCountExtra =
    transCount < minTransactionCount ? minTransactionCount - transCount : 0;

  const total = transactions.reduce(
    (prev, elem) => elem.balance + prev,
    openbalance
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
            verticalAlign: "top",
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
          {addTransactions.map((row) => (
            <tr key={id + row.name}>
              <>
                <td>
                  <Typography fontWeight={row.bold ? 800 : 500}>
                    {row.name}
                  </Typography>
                </td>
                <td align="right">
                  <Typography fontWeight={row.bold ? 800 : 500}>
                    {currency(row.balance, true)}
                  </Typography>
                </td>
              </>
            </tr>
          ))}
          {watch.map((watch) => {
            const isBook = watch.recordType === "book";
            const isAccount = isBook && watch.type === "Account";

            const href = isBook
              ? isAccount
                ? "/company/" + fy.id + "/account/" + watch.id
                : "/company/" + fy.id + "/ledger/" + watch.id
              : "/company/" + fy.id + "/group/" + watch.id;

            return (
              <tr key={id + watch.id}>
                <td>
                  <Link href={href} legacyBehavior>
                    <Typography fontWeight={500}>{watch.name}</Typography>
                  </Link>
                </td>
                <td align="right">
                  <Typography fontWeight={500}>
                    {currency(watch.balance, true)}
                  </Typography>
                </td>
              </tr>
            );
          })}
          {Array.apply(0, Array(transCountExtra)).map((v, i) => (
            <tr key={id + "transcount-extra" + i}>
              <td>
                <Typography>&nbsp;</Typography>
              </td>
              <td>
                <Typography>&nbsp;</Typography>
              </td>
            </tr>
          ))}
          {lastTransaction?.name ? (
            <tr key={id + "last-transaction"}>
              <td>
                <Typography fontWeight={lastTransaction.bold ? 800 : 500}>
                  {lastTransaction.name}
                </Typography>
              </td>
              <td align="right">
                <Typography fontWeight={lastTransaction.bold ? 800 : 500}>
                  {currency(lastTransaction.balance, true)}
                </Typography>
              </td>
            </tr>
          ) : (
            <tr key={id + "last-transaction-empty"}>
              <td>
                <Typography>&nbsp;</Typography>
              </td>
              <td>
                <Typography>&nbsp;</Typography>
              </td>
            </tr>
          )}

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
