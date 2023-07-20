import { WatchBookOrGroup } from "@/core/common";
import { currency } from "@/schema-utils";
import { Typography } from "@mui/material";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell, { tableCellClasses } from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { styled } from "@mui/material/styles";

const StyledTableCell = styled(TableCell)(({ theme }) => ({
  verticalAlign: "top",
  [`&.${tableCellClasses.head}`]: {
    backgroundColor: "rgba(156, 194, 255,0.3)",
    fontWeight: 600,
    fontStyle: "italic",
    fontSize: "80%",
  },
  [`&.${tableCellClasses.body}`]: {},
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  "&:nth-of-type(even)": {
    backgroundColor: "rgba(156, 194, 255,0.1)",
  },
  // hide last border
  "&:last-child td, &:last-child th": {
    border: 0,
  },
}));

type ViewTransaction = {
  name: string;
  balance: number;
  highlight?: boolean;
  recordType: "solo-transaction-string";
};

export const SoloReportingTable: React.FC<{
  transactions: Array<ViewTransaction | WatchBookOrGroup>;
}> = ({ transactions }) => {
  return (
    <>
      <Table size="small" sx={{ maxWidth: "100%", tableLayout: "fixed" }}>
        <TableHead>
          <TableRow>
            <StyledTableCell>Particular</StyledTableCell>
            <StyledTableCell align="right">Amount</StyledTableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {transactions.map((row) => (
            <StyledTableRow key={row.name}>
              <StyledTableCell>
                <Typography>{row.name}</Typography>
              </StyledTableCell>
              <StyledTableCell align="right">
                {currency(row.balance)}
              </StyledTableCell>
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
};
