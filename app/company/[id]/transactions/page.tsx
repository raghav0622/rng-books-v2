"use client";

import { useYearVouchers } from "@/core/year/hooks";
import {
  EntryActions,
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
import { RecurringButton } from "@/core/recurring/RecurringDialog";
import { PageHeader } from "@/components";
import { drCr, kindOfRecord } from "@/core/utils/drcr";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { useState } from "react";

const categoryLabel = {
  simple: "Entry",
  open: "Opening",
  close: "Closing",
  carry: "Carry",
} as const;

export default function TransactionsPage() {
  useYearVouchers();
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

  const [filter, setFilter] = useState("");
  const allRows = [...fy.transactions].sort((left, right) => {
    const leftTime = fireDate(left.date).getTime();
    const rightTime = fireDate(right.date).getTime();
    return leftTime - rightTime;
  });
  const rows = filter
    ? allRows.filter((row) =>
        rowMatches(
          filter,
          row.particular,
          row.reference,
          row.amount,
          fireDateString(row.date),
          bookName(row.primaryBook, row.primaryBookType),
          "secondaryBook" in row ? bookName(row.secondaryBook, row.secondaryBookType) : null,
          categoryLabel[row.transacionCategory]
        )
      )
    : allRows;

  return (
    <Container
      maxWidth="xl"
      sx={{
        py: { xs: 2, md: 3 },
        px: { xs: 1.5, sm: 2, md: 3 },
      }}
    >
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Entries"
        subtitle={
          allRows.length === 0
            ? "No entries yet. Import from Excel or post from a book."
            : allRows.length.toLocaleString("en-IN") + " entries, oldest first"
        }
        actions={
          <>
            <RecurringButton />
            <ImportTransactionsButton />
          </>
        }
      />
      {allRows.length > 0 ? (
        <Box sx={{ mb: 1.5 }}>
          <ListFilter value={filter} onChange={setFilter} placeholder="Filter: book, narration, amount, date" count={rows.length} />
        </Box>
      ) : null}
      {filter && rows.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          No entry matches “{filter}”.
        </Typography>
      ) : allRows.length === 0 ? (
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
            sx={{
              display: { xs: "flex", md: "none" },
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 3,
              overflow: "hidden",
            }}
          >
            {rows.map((row) => {
              const { debit, credit } = indianSides(row);

              return (
                <Stack
                  key={row.id}
                  data-entry-row
                  tabIndex={0}
                  aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{
                    px: 1.5,
                    py: 1,
                    "& + &": { borderTop: 1, borderColor: "divider" },
                  }}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>
                      {bookName(debit.id, debit.type) ? (
                        <BookCell name={bookName(debit.id, debit.type)} href={bookHref(debit.id, debit.type)} />
                      ) : null}
                      {bookName(debit.id, debit.type) && bookName(credit.id, credit.type) ? (
                        <Box component="span" sx={{ color: "text.disabled", mx: 0.5 }}>←</Box>
                      ) : null}
                      {bookName(credit.id, credit.type) ? (
                        <BookCell name={bookName(credit.id, credit.type)} href={bookHref(credit.id, credit.type)} />
                      ) : null}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                      {fireDateString(row.date)} · {categoryLabel[row.transacionCategory]}
                      {row.particular ? " · " + row.particular : ""}
                      {row.reference ? " · Ref " + row.reference : ""}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 13.5, whiteSpace: "nowrap" }}>
                    {currency(row.amount)}
                  </Typography>
                  <EntryActions entry={row} />
                </Stack>
              );
            })}
          </Stack>

          <TableContainer
            component={Paper}
            variant="outlined"
            sx={{
              display: { xs: "none", md: "block" },
              borderRadius: 3,
              borderColor: "divider",
              overflowX: "auto",
              "& .MuiTableCell-root": { py: 0.6, fontSize: 13.25 },
              "& .MuiTableCell-head": { py: 0.9, fontSize: 11 },
            }}
          >
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Kind</TableCell>
                  <TableCell>Dr (To)</TableCell>
                  <TableCell>Cr (By)</TableCell>
                  <TableCell>Narration</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell align="right" width={84}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const { debit, credit } = indianSides(row);

                  return (
                    <TableRow
                      key={row.id}
                      hover
                      data-entry-row
                      tabIndex={0}
                      aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
                    >
                      <TableCell sx={{ whiteSpace: "nowrap", color: "text.secondary" }}>
                        {fireDateString(row.date)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        <Box
                          component="span"
                          sx={{ fontSize: 11.5, fontWeight: 700, px: 0.75, py: 0.25, borderRadius: 1, bgcolor: "#F4F4F5" }}
                        >
                          {categoryLabel[row.transacionCategory]}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <BookCell
                          name={bookName(debit.id, debit.type)}
                          href={bookHref(debit.id, debit.type)}
                        />
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>
                        <BookCell
                          name={bookName(credit.id, credit.type)}
                          href={bookHref(credit.id, credit.type)}
                        />
                      </TableCell>
                      <TableCell
                        title={row.particular || undefined}
                        sx={{
                          maxWidth: 260,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          color: "text.secondary",
                        }}
                      >
                        {row.particular || (row.reference ? "" : "—")}
                        {row.reference ? (row.particular ? " · " : "") + "Ref " + row.reference : ""}
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
                      >
                        {currency(row.amount)}
                      </TableCell>
                      <TableCell align="right">
                        <EntryActions entry={row} />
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

/**
 * Which book sits on the Indian Dr side and which on the Cr side.
 * The primary book's side comes from the entry type and its kind
 * (accounts read money-in as Dr, ledgers read it as Cr); the other book
 * takes the opposite side.
 */
function indianSides(row: {
  type: "CR" | "DR";
  primaryBook?: string;
  primaryBookType?: string;
  secondaryBook?: string;
  secondaryBookType?: string;
}) {
  const primary = { id: row.primaryBook, type: row.primaryBookType };
  const secondary = { id: row.secondaryBook, type: row.secondaryBookType };
  const primarySide =
    row.primaryBookType === "capital"
      ? row.type === "CR" ? "Cr" : "Dr"
      : drCr(row.type === "CR" ? 1 : -1, kindOfRecord(row.primaryBookType));
  return primarySide === "Dr"
    ? { debit: primary, credit: secondary }
    : { debit: secondary, credit: primary };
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
