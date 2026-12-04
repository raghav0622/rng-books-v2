"use client";

import {
  EditTransactionButton,
  ImportTransactionsButton,
  useFYWatch,
} from "@/core";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  Box,
  Container,
  Link as MuiLink,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import Link from "next/link";

const categoryLabel = {
  simple: "Entry",
  open: "Opening",
  close: "Closing",
  carry: "Carry",
} as const;

export default function TransactionsPage() {
  const fy = useFYWatch();

  const bookName = (id?: string, type?: string) => {
    if (!id || !type) {
      return null;
    }
    if (type === "capital") {
      return "Capital A/c";
    }
    const books = type === "account-book" ? fy.accounts : fy.ledgers;
    return books.find((book) => book.id === id)?.name ?? "Missing book";
  };

  const bookHref = (id?: string, type?: string) => {
    if (!id || !type) {
      return null;
    }
    if (type === "capital") {
      return "/company/" + fy.id;
    }
    const section = type === "account-book" ? "account" : "ledger";
    return "/company/" + fy.id + "/" + section + "/" + id;
  };

  const rows = [...fy.transactions].sort((left, right) => {
    const leftTime = fireDate(left.date).getTime();
    const rightTime = fireDate(right.date).getTime();
    return leftTime - rightTime;
  });

  return (
    <Container
      maxWidth="xl"
      sx={{
        py: { xs: 2, sm: 3, md: 4 },
        px: { xs: 1.5, sm: 2, md: 3 },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        alignItems={{ sm: "flex-start" }}
        justifyContent="space-between"
        sx={{ mb: { xs: 2, sm: 3 } }}
      >
        <Stack spacing={0.5}>
          <Typography
            variant="h4"
            sx={{ fontSize: { xs: "1.5rem", sm: "2rem", md: "2.125rem" } }}
          >
            Transactions
          </Typography>
          <Typography color="text.secondary" variant="body2">
            {rows.length === 0
              ? "No entries in " + fy.name + " yet. Import from Excel or post from a book."
              : rows.length + " entries in " + fy.name + ", oldest first."}
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <ImportTransactionsButton />
        </Stack>
      </Stack>
      {rows.length === 0 ? (
        <Box
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            bgcolor: "background.paper",
            px: { xs: 2, sm: 3 },
            py: { xs: 4, sm: 6 },
            textAlign: "center",
          }}
        >
          <Typography variant="h6">No transactions yet</Typography>
          <Typography color="text.secondary">
            Entries made in an account or ledger will show up here.
          </Typography>
        </Box>
      ) : (
        <>
          <Stack
            spacing={1.25}
            sx={{ display: { xs: "flex", md: "none" } }}
          >
            {rows.map((row) => {
              const debit =
                row.type === "DR"
                  ? { id: row.primaryBook, type: row.primaryBookType }
                  : { id: row.secondaryBook, type: row.secondaryBookType };
              const credit =
                row.type === "CR"
                  ? { id: row.primaryBook, type: row.primaryBookType }
                  : { id: row.secondaryBook, type: row.secondaryBookType };

              return (
                <Paper
                  key={row.id}
                  variant="outlined"
                  sx={{ p: 1.5, borderRadius: 2 }}
                >
                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                    >
                      <Typography variant="body2" color="text.secondary">
                        {fireDateString(row.date)} ·{" "}
                        {categoryLabel[row.transacionCategory]}
                      </Typography>
                      <Typography fontWeight={700} whiteSpace="nowrap">
                        {currency(row.amount)}
                      </Typography>
                    </Stack>
                    <Stack
                      direction="row"
                      spacing={1}
                      justifyContent="space-between"
                      sx={{ minWidth: 0 }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="caption" color="text.secondary">
                          Debit
                        </Typography>
                        <Box>
                          <BookCell
                            name={bookName(debit.id, debit.type)}
                            href={bookHref(debit.id, debit.type)}
                          />
                        </Box>
                      </Box>
                      <Box sx={{ minWidth: 0, flex: 1, textAlign: "right" }}>
                        <Typography variant="caption" color="text.secondary">
                          Credit
                        </Typography>
                        <Box>
                          <BookCell
                            name={bookName(credit.id, credit.type)}
                            href={bookHref(credit.id, credit.type)}
                          />
                        </Box>
                      </Box>
                    </Stack>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                    >
                      {row.particular ? (
                        <Typography variant="body2" color="text.secondary">
                          {row.particular}
                        </Typography>
                      ) : (
                        <span />
                      )}
                      <EditTransactionButton transaction={row} />
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{
              display: { xs: "none", md: "block" },
              borderRadius: 2,
              borderColor: "divider",
              overflowX: "auto",
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Kind</TableCell>
                  <TableCell>Debit</TableCell>
                  <TableCell>Credit</TableCell>
                  <TableCell>Note</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="right" width={56}>
                    Edit
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const debit =
                    row.type === "DR"
                      ? {
                          id: row.primaryBook,
                          type: row.primaryBookType,
                        }
                      : {
                          id: row.secondaryBook,
                          type: row.secondaryBookType,
                        };
                  const credit =
                    row.type === "CR"
                      ? {
                          id: row.primaryBook,
                          type: row.primaryBookType,
                        }
                      : {
                          id: row.secondaryBook,
                          type: row.secondaryBookType,
                        };

                  return (
                    <TableRow key={row.id} hover>
                      <TableCell>{fireDateString(row.date)}</TableCell>
                      <TableCell>
                        {categoryLabel[row.transacionCategory]}
                      </TableCell>
                      <TableCell>
                        <BookCell
                          name={bookName(debit.id, debit.type)}
                          href={bookHref(debit.id, debit.type)}
                        />
                      </TableCell>
                      <TableCell>
                        <BookCell
                          name={bookName(credit.id, credit.type)}
                          href={bookHref(credit.id, credit.type)}
                        />
                      </TableCell>
                      <TableCell>{row.particular || "—"}</TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                      >
                        {currency(row.amount)}
                      </TableCell>
                      <TableCell align="right">
                        <EditTransactionButton transaction={row} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Container>
  );
}

function BookCell({ name, href }: { name: string | null; href: string | null }) {
  if (!name || !href) {
    return <>—</>;
  }

  return (
    <MuiLink component={Link} href={href} underline="hover" color="inherit">
      {name}
    </MuiLink>
  );
}
