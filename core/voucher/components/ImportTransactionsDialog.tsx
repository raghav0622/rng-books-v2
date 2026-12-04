"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { UploadFile } from "@mui/icons-material";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { useAccountAPI, useAccountsList } from "../../account";
import {
  builtinGroupIdForType,
  useGroupAPI,
  useGroupsList,
} from "../../group";
import { useLedgerAPI, useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../_api";
import { BookType } from "../_schema";
import {
  TransactionImportIssue,
  TransactionImportRow,
  downloadTransactionImportTemplate,
  parseTransactionImportFile,
} from "../importTransactionsExcel";

function ensureGroupId(
  bookType: BookType,
  groups: { id: string; name: string; type: "Account" | "Ledger" }[],
  createGroup: (payload: {
    name: string;
    type: "Account" | "Ledger";
    group: string;
    summarize: boolean;
    description?: string;
  }) => { id: string },
  cache: Map<string, string>
) {
  const kind = bookType === "account-book" ? "Account" : "Ledger";
  const name =
    bookType === "account-book" ? "Imported Accounts" : "Imported Ledgers";
  const cached = cache.get(kind);
  if (cached) {
    return cached;
  }
  const existing = groups.find(
    (group) =>
      group.type === kind && group.name.toLowerCase() === name.toLowerCase()
  );
  if (existing) {
    cache.set(kind, existing.id);
    return existing.id;
  }
  const created = createGroup({
    name,
    type: kind,
    group: builtinGroupIdForType(kind),
    summarize: false,
    description: "Created during transaction import",
  });
  cache.set(kind, created.id);
  return created.id;
}

export function ImportTransactionsButton() {
  const fy = useFYWatch();
  const inputRef = useRef<HTMLInputElement>(null);
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { groups } = useGroupsList();
  const { createAccount } = useAccountAPI();
  const { createLedger } = useLedgerAPI();
  const { createGroup } = useGroupAPI();
  const { createSimpleVoucher } = useVoucherAPI();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<TransactionImportRow[]>([]);
  const [issues, setIssues] = useState<TransactionImportIssue[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  if (fy.locked) {
    return null;
  }

  const existingBooks = [
    ...accounts.map((book) => ({
      id: book.id,
      name: book.name,
      recordType: book.recordType as BookType,
    })),
    ...ledgers.map((book) => ({
      id: book.id,
      name: book.name,
      recordType: book.recordType as BookType,
    })),
  ];

  const reset = () => {
    setRows([]);
    setIssues([]);
    setMessage(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const onPick = async (file: File | null) => {
    if (!file) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const parsed = await parseTransactionImportFile(
        file,
        fireDate(fy.fyStart),
        fireDate(fy.fyEnd)
      );
      setRows(parsed.rows);
      setIssues(parsed.issues);
      setOpen(true);
    } catch (err) {
      setRows([]);
      setIssues([
        {
          rowNumber: 0,
          message:
            err instanceof Error
              ? err.message
              : "The Excel file could not be read.",
        },
      ]);
      setOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const resolveBook = (
    name: string,
    bookType: BookType,
    live: { id: string; name: string; recordType: BookType }[],
    groupCache: Map<string, string>
  ) => {
    const existing = live.find(
      (book) =>
        book.name.toLowerCase() === name.toLowerCase() &&
        book.recordType === bookType
    );
    if (existing) {
      return existing;
    }

    const sameName = live.find(
      (book) => book.name.toLowerCase() === name.toLowerCase()
    );
    if (sameName) {
      throw new APIError(
        `"${name}" already exists as ${
          sameName.recordType === "account-book" ? "an account" : "a ledger"
        }.`
      );
    }

    const groupId = ensureGroupId(bookType, groups, createGroup, groupCache);
    if (bookType === "account-book") {
      const created = createAccount({
        name,
        group: groupId,
        openDate: fireDate(fy.fyStart),
        description: "Created during transaction import",
      });
      const next = {
        id: created.id,
        name: created.name,
        recordType: created.recordType as BookType,
      };
      live.push(next);
      return next;
    }

    const created = createLedger({
      name,
      group: groupId,
      description: "Created during transaction import",
    });
    const next = {
      id: created.id,
      name: created.name,
      recordType: created.recordType as BookType,
    };
    live.push(next);
    return next;
  };

  const importRows = () => {
    setBusy(true);
    setMessage(null);
    try {
      const live = [...existingBooks];
      const groupCache = new Map<string, string>();
      let created = 0;

      rows.forEach((row) => {
        const primary = resolveBook(
          row.bookName,
          row.bookType,
          live,
          groupCache
        );
        const secondary = resolveBook(
          row.linkBookName,
          row.linkBookType,
          live,
          groupCache
        );

        createSimpleVoucher({
          primaryBook: primary.id,
          primaryBookType: primary.recordType,
          secondaryBook: secondary.id,
          secondaryBookType: secondary.recordType,
          type: row.type,
          amount: row.amount,
          date: row.date,
          particular: row.particular,
        });
        created += 1;
      });

      setMessage(
        `Imported ${created} transaction${created === 1 ? "" : "s"}.`
      );
      setRows([]);
    } catch (err) {
      setMessage(
        err instanceof APIError
          ? err.message
          : "Import stopped because a row could not be created."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        hidden
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
      />
      <Button
        size="small"
        variant="outlined"
        startIcon={<UploadFile />}
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        Import Excel
      </Button>
      <Button
        size="small"
        variant="text"
        disabled={busy}
        onClick={() =>
          downloadTransactionImportTemplate(
            fireDate(fy.fyStart),
            existingBooks
          )
        }
      >
        Template
      </Button>

      <Dialog
        open={open}
        onClose={() => {
          if (!busy) {
            setOpen(false);
            reset();
          }
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Import transactions</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              Each Excel row becomes a transaction between two books. Book
              names match without caring about capital letters. Missing books
              are created from Book Type. Use Save after import.
            </Typography>
            {rows.length ? (
              <Alert severity="info">
                Ready to import {rows.length} transaction
                {rows.length === 1 ? "" : "s"}.
              </Alert>
            ) : null}
            {issues.length ? (
              <Alert severity="warning">
                <Stack spacing={0.5}>
                  {issues.slice(0, 8).map((issue) => (
                    <Typography
                      key={`${issue.rowNumber}-${issue.message}`}
                      variant="body2"
                    >
                      {issue.rowNumber
                        ? `Row ${issue.rowNumber}: ${issue.message}`
                        : issue.message}
                    </Typography>
                  ))}
                  {issues.length > 8 ? (
                    <Typography variant="body2">
                      And {issues.length - 8} more.
                    </Typography>
                  ) : null}
                </Stack>
              </Alert>
            ) : null}
            {message ? (
              <Alert severity={rows.length ? "warning" : "success"}>
                {message}
              </Alert>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setOpen(false);
              reset();
            }}
            disabled={busy}
          >
            Close
          </Button>
          <Button
            variant="contained"
            disabled={busy || rows.length === 0}
            onClick={importRows}
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
