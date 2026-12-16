"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import { ArrowDownward, ArrowUpward, Delete, Edit } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  IconButton,
  Link as MuiLink,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  styled,
} from "@mui/material";
import Link from "next/link";
import dayjs from "dayjs";
import React, { useEffect, useMemo, useState } from "react";
import {
  FyPeriod,
  PeriodChips,
  filterBookEntries,
  fyPeriodChips,
  openingBeforePeriod,
  periodDebitCredit,
} from "../../book";
import { AccountBook, useAccountAPI } from "../../account";
import { Company } from "../../company";
import { FY } from "../../fy";
import { LedgerBook, useLedgerAPI } from "../../ledger";
import { useVoucherAPI } from "../_api";
import { drCr, kindOfRecord, money } from "../../utils/drcr";
import { Book, useBookEntryAPI } from "../_book-api";
import { BookEntry, SimpleVoucher, SpecialVoucher } from "../_schema";
import {
  useUpdateSpecialTransactionModal,
  useUpdateTransactionModal,
} from "./UpdateSimpleVoucher";
import { MassEditTransactions } from "./MassEditTransactions";

type BasicTableProps = { book: Book; fy: FY & { company: Company } };
const useBookState = () => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const getBook = (
    id: string,
    type: "account-book" | "ledger-book" | "capital"
  ): (AccountBook | LedgerBook | { locked?: boolean }) | undefined => {
    if (type === "capital") {
      return { locked: false };
    }
    if (type === "account-book") {
      return getAccountState(id);
    }
    return getLedgerState(id);
  };

  return { getBook };
};
const MoveUpTransaction: React.FC<{
  book: Book;
  transaction: BookEntry;
}> = ({ book, transaction }) => {
  const { moveEntryUp: mutate } = useBookEntryAPI();
  const openTrans = transaction.serial === 1;
  const currentTransDate = fireDate(transaction.date);
  const prevTransDate =
    !openTrans && fireDate(book.transactions[transaction.serial - 2].date);
  const prevAndCurrentSame =
    prevTransDate && dayjs(currentTransDate).isSame(prevTransDate);
  const primaryLock = book.locked;

  if (primaryLock || openTrans || !prevAndCurrentSame) {
    return null;
  }
  return (
    <Tooltip title="Move up (same date)">
    <IconButton aria-label="Move up (same date)"
      onClick={async () => {
        mutate(book, transaction);
      }}
      size="small"
    >
      <ArrowUpward />
    </IconButton>
    </Tooltip>
  );
};

const MoveDownTransaction: React.FC<{
  book: Book;
  transaction: BookEntry;
}> = ({ book, transaction }) => {
  const { moveEntryDown: mutate } = useBookEntryAPI();
  const lastTransaction = transaction.serial === book.transactionCount;
  const currentTransDate = fireDate(transaction.date);
  const nextTransDate =
    !lastTransaction && fireDate(book.transactions[transaction.serial].date);
  const prevAndCurrentSame =
    nextTransDate && dayjs(currentTransDate).isSame(nextTransDate);
  const primaryLock = book.locked;

  if (primaryLock || lastTransaction || !prevAndCurrentSame) {
    return null;
  }
  return (
    <Tooltip title="Move down (same date)">
    <IconButton aria-label="Move down (same date)"
      onClick={async () => {
        mutate(book, transaction);
      }}
      size="small"
    >
      <ArrowDownward />
    </IconButton>
    </Tooltip>
  );
};

const DeleteTransactionBtn: React.FC<{
  transaction: BookEntry;
}> = ({ transaction }) => {
  const { getBook } = useBookState();

  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType)?.locked ||
    false;

  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook, transaction.secondaryBookType)?.locked
    : false;

  const { deleteVoucher } = useVoucherAPI();

  if (primaryLock || secondaryLock) {
    return null;
  }
  return (
    <Tooltip title="Delete entry">
    <IconButton aria-label="Delete entry"
      size="small"
      onClick={async () => {
        deleteVoucher(transaction);
      }}
    >
      <Delete fontSize="inherit" />
    </IconButton>
    </Tooltip>
  );
};

function MountedSimpleEdit({ transaction }: { transaction: SimpleVoucher }) {
  const { open, content } = useUpdateTransactionModal(transaction);
  const openRef = React.useRef(open);
  openRef.current = open;
  React.useEffect(() => {
    openRef.current();
  }, []);
  return content;
}

function MountedSpecialEdit({ transaction }: { transaction: SpecialVoucher }) {
  const { open, content } = useUpdateSpecialTransactionModal(transaction);
  const openRef = React.useRef(open);
  openRef.current = open;
  React.useEffect(() => {
    openRef.current();
  }, []);
  return content;
}

const UpdateSimpleVoucher: React.FC<{
  transaction: SimpleVoucher;
  active: boolean;
  onOpen: () => void;
}> = ({ transaction, active, onOpen }) => {
  const { getBook } = useBookState();
  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType)?.locked ||
    false;
  const secondaryLock = transaction.secondaryBook
    ? getBook(transaction.secondaryBook, transaction.secondaryBookType)?.locked
    : false;

  if (primaryLock || secondaryLock) {
    return null;
  }

  if (!active) {
    return (
      <Tooltip title="Edit entry">
      <IconButton aria-label="Edit entry" onClick={onOpen} size="small">
        <Edit fontSize="inherit" />
      </IconButton>
      </Tooltip>
    );
  }

  return <MountedSimpleEdit transaction={transaction} />;
};

const UpdateSpecialVoucher: React.FC<{
  transaction: SpecialVoucher;
  active: boolean;
  onOpen: () => void;
}> = ({ transaction, active, onOpen }) => {
  const { getBook } = useBookState();
  const primaryLock =
    getBook(transaction.primaryBook, transaction.primaryBookType)?.locked ||
    false;

  if (primaryLock) {
    return null;
  }

  if (!active) {
    return (
      <Tooltip title="Edit entry">
      <IconButton aria-label="Edit entry" onClick={onOpen} size="small">
        <Edit fontSize="inherit" />
      </IconButton>
      </Tooltip>
    );
  }

  return <MountedSpecialEdit transaction={transaction} />;
};

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  "&:nth-of-type(even)": {
    backgroundColor: theme.palette.action.hover,
  },
}));

export const TransactionDetail: React.FC<{
  viewer: Book;
  transaction: SimpleVoucher;
}> = ({ viewer, transaction }) => {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  const primaryBook =
    transaction.primaryBookType === "account-book"
      ? getAccountState(transaction.primaryBook)
      : getLedgerState(transaction.primaryBook);
  const secondaryBook =
    transaction.secondaryBookType === "account-book"
      ? getAccountState(transaction.secondaryBook)
      : getLedgerState(transaction.secondaryBook);

  if (!primaryBook || !secondaryBook) {
    return null;
  }

  const other = viewer.id === primaryBook.id ? secondaryBook : primaryBook;
  // Indian ledger wording: the Dr side reads "To <account>", the Cr side "By <account>".
  const side = drCr(transaction.type === "CR" ? 1 : -1, kindOfRecord(viewer.recordType));

  return (
    <>
      {side === "Dr" ? "To " : "By "}
      <b>{other.name}</b>
    </>
  );
};
export const TransactionReport: React.FC<BasicTableProps> = ({ fy, book }) => {
  const allTransactions = book.transactions;
  const [period, setPeriod] = useState<FyPeriod>({ kind: "fy", id: "fy" });
  const chips = useMemo(
    () => fyPeriodChips(fy.name, fy.fyStart, fy.fyEnd),
    [fy.name, fy.fyStart, fy.fyEnd]
  );
  const transactions = useMemo(
    () => filterBookEntries(allTransactions, period, fy.fyStart, fy.fyEnd),
    [allTransactions, period, fy.fyStart, fy.fyEnd]
  );
  const totals = useMemo(() => periodDebitCredit(transactions), [transactions]);
  const opening = useMemo(
    () => openingBeforePeriod(allTransactions, period, fy.fyStart, fy.fyEnd),
    [allTransactions, period, fy.fyStart, fy.fyEnd]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setNotice(null);
    setPeriod({ kind: "fy", id: "fy" });
  }, [book.id]);
  const selected = transactions.filter((row) => selectedIds.includes(row.id));
  const allSelected =
    transactions.length > 0 && selected.length === transactions.length;

  const editsLocked = book.locked || !!fy.locked;

  const closingBalance =
    transactions.length > 0
      ? transactions[transactions.length - 1].nextBalance
      : opening;

  // Indian columns: Dr first, then Cr. For an account a CR entry (money in)
  // is a Dr; for a ledger a DR entry is a Dr. Only labels move, not values.
  const kind = kindOfRecord(book.recordType);
  const drType = kind === "account" ? "CR" : "DR";
  const crType = kind === "account" ? "DR" : "CR";
  const drTotal = kind === "account" ? totals.credit : totals.debit;
  const crTotal = kind === "account" ? totals.debit : totals.credit;
  const typeColor = (type: string) => (type === "CR" ? "success.main" : "error.main");

  return (
    <Stack gap={1.5}>
      <PeriodChips chips={chips} value={period} onChange={setPeriod} />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" },
          border: 1,
          borderColor: "divider",
          borderRadius: 3,
          bgcolor: "background.paper",
          overflow: "hidden",
        }}
      >
        {[
          { label: "Opening", value: money(opening, kind), color: opening >= 0 ? "success.main" : "error.main" },
          { label: "Debit", value: currency(drTotal), color: typeColor(drType) },
          { label: "Credit", value: currency(crTotal), color: typeColor(crType) },
          { label: "Closing", value: money(closingBalance, kind), color: closingBalance >= 0 ? "success.main" : "error.main" },
        ].map((stat, index) => (
          <Box
            key={stat.label}
            sx={{
              px: { xs: 1.25, md: 1.75 },
              py: 1,
              borderLeft: { xs: index % 2 ? "1px solid #E6E8F2" : "none", md: index ? "1px solid #E6E8F2" : "none" },
              borderTop: { xs: index > 1 ? "1px solid #E6E8F2" : "none", md: "none" },
              minWidth: 0,
            }}
          >
            <Typography sx={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>
              {stat.label}
              {stat.label === "Debit" || stat.label === "Credit" ? (
                <Box component="span" sx={{ ml: 0.5, color: "text.disabled" }}>
                  · {transactions.length}
                </Box>
              ) : null}
            </Typography>
            <Typography noWrap sx={{ fontWeight: 800, fontSize: { xs: 14, md: 16 }, color: stat.color, letterSpacing: -0.2 }}>
              {stat.value}
            </Typography>
          </Box>
        ))}
      </Box>

      {transactions.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          No entries in this period.
        </Typography>
      ) : null}
      {selected.length > 0 && !editsLocked ? (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            position: "sticky",
            bottom: { xs: 92, md: 16 },
            zIndex: 5,
            order: 10,
            alignSelf: "center",
            px: 1,
            py: 0.75,
            pl: 2,
            borderRadius: 99,
            color: "#27272A",
            bgcolor: "rgba(255,255,255,.96)",
            border: "1px solid #E4E4E7",
            backdropFilter: "blur(10px)",
            boxShadow: "0 12px 30px -12px rgba(0,0,0,.2)",
            maxWidth: "100%",
            overflowX: "auto",
            "& > *": { flexShrink: 0 },
          }}
        >
          <Typography sx={{ fontWeight: 700, fontSize: 13.5, pr: 0.5 }}>
            {selected.length} selected
          </Typography>
          <Button
            size="small"
            sx={{ color: "#52525B" }}
            disabled={allSelected}
            onClick={() => setSelectedIds(transactions.map((row) => row.id))}
          >
            All
          </Button>
          <Button size="small" sx={{ color: "#52525B" }} onClick={() => setSelectedIds([])}>
            Clear
          </Button>
          <MassEditTransactions
            book={book}
            selected={selected}
            onDone={(message) => {
              setSelectedIds([]);
              setNotice(message);
            }}
          />
        </Stack>
      ) : null}
      {notice ? (
        <Alert severity="success" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      ) : null}
      {transactions.length > 0 ? (
        <Box
          sx={{
            display: { xs: "block", md: "none" },
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          {transactions.map((row: BookEntry) => {
            const isSelected = selectedIds.includes(row.id);
            return (
              <Stack
                key={row.id}
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{
                  px: 1.25,
                  py: 0.9,
                  bgcolor: isSelected ? "action.selected" : "transparent",
                  "& + &": { borderTop: "1px solid", borderColor: "divider" },
                }}
                onClick={
                  editsLocked
                    ? undefined
                    : () =>
                        setSelectedIds((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id]
                        )
                }
              >
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                    borderRadius: 2,
                    display: "grid",
                    placeItems: "center",
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: row.type === "CR" ? "success.main" : "error.main",
                    bgcolor: row.type === "CR" ? "success.light" : "error.light",
                  }}
                >
                  {drCr(row.type === "CR" ? 1 : -1, kind)}
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    {row.secondaryBook ? (
                      <TransactionDetail viewer={book} transaction={row} />
                    ) : (
                      row.particular || "Entry #" + row.serial
                    )}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    #{row.serial} · {fireDateString(row.date)}
                    {row.secondaryBook && row.particular ? " · " + row.particular : ""}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                      color: row.type === "CR" ? "success.main" : "error.main",
                    }}
                  >
                    {currency(row.amount)}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: "text.secondary", whiteSpace: "nowrap" }}>
                    Bal {money(row.nextBalance, kind)}
                  </Typography>
                </Box>
                {editsLocked ? null : (
                  <Box onClick={(event) => event.stopPropagation()} sx={{ flexShrink: 0, ml: -0.5 }}>
                    {row.transacionCategory === "simple" ? (
                      <UpdateSimpleVoucher
                        transaction={row}
                        active={editingId === row.id}
                        onOpen={() => setEditingId(row.id)}
                      />
                    ) : (
                      <UpdateSpecialVoucher
                        transaction={row}
                        active={editingId === row.id}
                        onOpen={() => setEditingId(row.id)}
                      />
                    )}
                  </Box>
                )}
              </Stack>
            );
          })}
        </Box>
      ) : null}
      <TableContainer
        component={Paper}
        variant="outlined"
        sx={{
          display: { xs: "none", md: "block" },
          borderRadius: 3,
          borderColor: "divider",
          "& .MuiTableCell-root": { py: 0.6, fontSize: 13.25 },
          "& .MuiTableCell-head": { py: 0.9, fontSize: 11 },
          "& .MuiIconButton-root": { p: 0.5 },
        }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              {editsLocked ? null : (
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={selected.length > 0 && !allSelected}
                    onChange={() =>
                      setSelectedIds(
                        allSelected ? [] : transactions.map((row) => row.id)
                      )
                    }
                  />
                </TableCell>
              )}
              <TableCell>#</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Particular</TableCell>
              <TableCell align="right">Debit (Dr)</TableCell>
              <TableCell align="right">Credit (Cr)</TableCell>
              <TableCell>Balance</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {transactions.map((row: BookEntry) => (
              <StyledTableRow key={row.id}>
                {editsLocked ? null : (
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(row.id)}
                      onChange={() =>
                        setSelectedIds((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id]
                        )
                      }
                    />
                  </TableCell>
                )}
                <TableCell component="td" scope="row">
                  {row.serial}
                </TableCell>
                <TableCell component="td" scope="row">
                  {fireDateString(row.date)}
                </TableCell>
                <TableCell component="td" scope="row">
                  {row.secondaryBook && (
                    <TransactionDetail viewer={book} transaction={row} />
                  )}
                  {row.particular && (
                    <>
                      {row.secondaryBook ? <br /> : null}
                      {row.particular}
                    </>
                  )}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  align="right"
                  sx={{ color: typeColor(drType), fontWeight: 600, whiteSpace: "nowrap" }}
                >
                  {row.type === drType ? currency(row.amount) : ""}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  align="right"
                  sx={{ color: typeColor(crType), fontWeight: 600, whiteSpace: "nowrap" }}
                >
                  {row.type === crType ? currency(row.amount) : ""}
                </TableCell>
                <TableCell
                  component="td"
                  scope="row"
                  sx={{ fontWeight: 700, whiteSpace: "nowrap", color: row.nextBalance >= 0 ? "success.main" : "error.main" }}
                >
                  {money(row.nextBalance, kind)}
                </TableCell>
                <TableCell component="td" scope="row">
                  {editsLocked ? null : (
                    <>
                      {row.transacionCategory === "simple" ? (
                        <>
                          <UpdateSimpleVoucher
                            transaction={row}
                            active={editingId === row.id}
                            onOpen={() => setEditingId(row.id)}
                          />
                          <DeleteTransactionBtn transaction={row} />
                          <MoveDownTransaction book={book} transaction={row} />
                          <MoveUpTransaction book={book} transaction={row} />
                        </>
                      ) : (
                        <UpdateSpecialVoucher
                          transaction={row}
                          active={editingId === row.id}
                          onOpen={() => setEditingId(row.id)}
                        />
                      )}
                    </>
                  )}
                  {/* <MoveUpTransaction book={book} transaction={row} />
                <MoveDownTransaction book={book} transaction={row} />

                <DeleteTransactionBtn transaction={row} /> */}
                </TableCell>
              </StyledTableRow>
            ))}
            {transactions.length > 0 ? (
              <TableRow>
                <TableCell
                  colSpan={editsLocked ? 4 : 5}
                  sx={{ fontWeight: 700 }}
                >
                  Period total
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: typeColor(drType), fontWeight: 700 }}
                >
                  {drTotal ? currency(drTotal) : ""}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: typeColor(crType), fontWeight: 700 }}
                >
                  {crTotal ? currency(crTotal) : ""}
                </TableCell>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                  {money(closingBalance, kind)}
                </TableCell>
                <TableCell />
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
};
