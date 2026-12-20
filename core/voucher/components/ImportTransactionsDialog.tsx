"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { UploadFile } from "@mui/icons-material";
import {
  Box,
  Tooltip,
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { useAccountsList } from "../../account";
import {
  builtinGroupIdForType,
  useGroupsList,
} from "../../group";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useYearContext } from "../../year/context";
import { YearDraft } from "../../year/draft";
import { BookType } from "../_schema";
import { duplicateKey } from "../duplicates";
import {
  TransactionImportIssue,
  TransactionImportRow,
  downloadTransactionImportTemplate,
  parseTransactionImportFile,
} from "../importTransactionsExcel";

function ensureGroupId(
  bookType: BookType,
  groups: { id: string; name: string; type: "Account" | "Ledger" }[],
  draft: YearDraft,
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
  const created = draft.createGroup({
    name,
    type: kind,
    group: builtinGroupIdForType(kind),
    summarize: false,
    description: "Created during transaction import",
  });
  cache.set(kind, created.id);
  return created.id;
}

function ensureNamedGroup(
  bookType: BookType,
  groupName: string,
  groups: { id: string; name: string; type: "Account" | "Ledger" }[],
  draft: YearDraft,
  cache: Map<string, string>
) {
  const kind = bookType === "account-book" ? "Account" : "Ledger";
  const key = `${kind}:${groupName.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }
  const existing = groups.find(
    (group) => group.name.toLowerCase() === groupName.toLowerCase()
  );
  if (existing) {
    if (existing.type !== kind) {
      throw new APIError(
        `Group "${groupName}" is for ${
          existing.type === "Account" ? "accounts" : "ledgers"
        }.`
      );
    }
    cache.set(key, existing.id);
    return existing.id;
  }
  const created = draft.createGroup({
    name: groupName,
    type: kind,
    group: builtinGroupIdForType(kind),
    summarize: false,
    description: "Created during transaction import",
  });
  cache.set(key, created.id);
  return created.id;
}

export function ImportTransactionsButton({
  fixedBook,
}: {
  fixedBook?: {
    id: string;
    name: string;
    recordType: BookType;
    locked?: boolean;
  };
} = {}) {
  const fy = useFYWatch();
  const inputRef = useRef<HTMLInputElement>(null);
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { groups } = useGroupsList();
  const { mutate, ensureFullYear, snapshotFy } = useYearContext();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<TransactionImportRow[]>([]);
  const [issues, setIssues] = useState<TransactionImportIssue[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  /** Row numbers of entries that are already in the books. */
  const [repeats, setRepeats] = useState<Set<number>>(new Set());
  const [skipRepeats, setSkipRepeats] = useState(true);

  if (fy.locked || fixedBook?.locked) {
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
    setRepeats(new Set());
    setSkipRepeats(true);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const findRepeats = async (parsed: TransactionImportRow[]) => {
    // Importing needs the whole year anyway, so this adds no extra read.
    await ensureFullYear();
    const known = new Set((snapshotFy()?.transactions ?? []).map((entry) => duplicateKey(entry)));
    const idOf = (name: string, type: BookType) =>
      existingBooks.find(
        (book) => book.recordType === type && book.name.toLowerCase() === name.toLowerCase()
      )?.id;
    return new Set(
      parsed
        .filter((row) => {
          const primaryBook = fixedBook?.id ?? idOf(row.bookName, row.bookType);
          const secondaryBook = idOf(row.linkBookName, row.linkBookType);
          if (!primaryBook || !secondaryBook) {
            return false;
          }
          return known.has(
            duplicateKey({
              ...row,
              primaryBook,
              primaryBookType: fixedBook?.recordType ?? row.bookType,
              secondaryBook,
              secondaryBookType: row.linkBookType,
            })
          );
        })
        .map((row) => row.rowNumber)
    );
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
        fireDate(fy.fyEnd),
        fixedBook
      );
      setRepeats(parsed.rows.length ? await findRepeats(parsed.rows) : new Set());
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
    draft: YearDraft,
    name: string,
    bookType: BookType,
    live: { id: string; name: string; recordType: BookType }[],
    groupCache: Map<string, string>,
    choice: { create: boolean; groupName?: string; rowNumber: number }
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
        `Row ${choice.rowNumber}: "${name}" already exists as ${
          sameName.recordType === "account-book" ? "an account" : "a ledger"
        }.`
      );
    }

    if (!choice.create) {
      throw new APIError(
        `Row ${choice.rowNumber}: "${name}" does not exist. Set If missing to Create to add it.`
      );
    }

    const groupId = choice.groupName
      ? ensureNamedGroup(
          bookType,
          choice.groupName,
          groups,
          draft,
          groupCache
        )
      : ensureGroupId(bookType, groups, draft, groupCache);
    if (bookType === "account-book") {
      const created = draft.createAccount({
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

    const created = draft.createLedger({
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

  const toImport = skipRepeats ? rows.filter((row) => !repeats.has(row.rowNumber)) : rows;

  const importRows = async () => {
    setBusy(true);
    setMessage(null);
    try {
      let created = 0;
      await mutate((draft) => {
        const live = [...existingBooks];
        const groupCache = new Map<string, string>();
        toImport.forEach((row) => {
          const primary = fixedBook
            ? {
                id: fixedBook.id,
                name: fixedBook.name,
                recordType: fixedBook.recordType,
              }
            : resolveBook(
                draft,
                row.bookName,
                row.bookType,
                live,
                groupCache,
                {
                  create: row.createBook,
                  groupName: row.bookGroupName,
                  rowNumber: row.rowNumber,
                }
              );
          const secondary = resolveBook(
            draft,
            row.linkBookName,
            row.linkBookType,
            live,
            groupCache,
            {
              create: row.createLinkBook,
              groupName: row.linkGroupName,
              rowNumber: row.rowNumber,
            }
          );

          draft.createSimpleVoucher({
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
      <Tooltip title="Import entries from an Excel file">
      <Button
        size="small"
        variant="outlined"
        startIcon={<UploadFile />}
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        sx={{
          height: 34,
          minWidth: 0,
          px: { xs: 1, sm: 1.5 },
          "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 }, ml: { xs: 0, sm: -0.5 } },
        }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          Import Excel
        </Box>
      </Button>
      </Tooltip>
      <Tooltip title="Download a blank Excel template with your books">
      <Button
        size="small"
        variant="text"
        disabled={busy}
        sx={{ height: 34, minWidth: 0, px: 1, whiteSpace: "nowrap" }}
        onClick={() =>
          downloadTransactionImportTemplate(
            fireDate(fy.fyStart),
            existingBooks,
            groups.map((group) => ({ name: group.name, type: group.type })),
            fixedBook
          )
        }
      >
        Template
      </Button>
      </Tooltip>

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
              {fixedBook
                ? `Each row is posted on ${fixedBook.name}. Link Book is the other side. Create adds a missing link book. Import saves immediately.`
                : "Each Excel row becomes a transaction between two books. If a name is new, set If Book Missing or If Link Missing to Create and pick a group. Require existing leaves unknown names alone. Import saves immediately."}
            </Typography>
            {rows.length ? (
              <Alert severity="info">
                Ready to import {toImport.length} transaction
                {toImport.length === 1 ? "" : "s"}.
              </Alert>
            ) : null}
            {rows.length && repeats.size ? (
              <Alert severity="warning">
                {repeats.size === 1
                  ? "1 row is already in the books"
                  : `${repeats.size} rows are already in the books`}{" "}
                (same date, amount and books).
                <Box>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={skipRepeats}
                        onChange={(event) => setSkipRepeats(event.target.checked)}
                      />
                    }
                    label={<Typography variant="body2">Skip them</Typography>}
                  />
                </Box>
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
            disabled={busy || toImport.length === 0}
            onClick={importRows}
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
