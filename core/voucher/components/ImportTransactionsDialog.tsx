"use client";

import { ToolbarRow, useInToolbarMenu } from "@/components/ToolbarMenu";
import { APIError } from "@/rng-resource";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { DescriptionOutlined, UploadFileOutlined } from "@mui/icons-material";
import {
  ToggleButton,
  ToggleButtonGroup,
  Alert,
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
} from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Tip, Typography } from "@/components/ui";
import { useRef, useState } from "react";
import { useAccountsList } from "../../account";
import { builtinGroupIdForType, useGroupsList } from "../../group";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { heading, tray, trayLine } from "../../theme/theme";
import { useYearContext } from "../../year/context";
import { BookType } from "../_schema";
import { duplicateKey } from "../duplicates";
import {
  TransactionImportIssue,
  TransactionImportRow,
  downloadTransactionImportTemplate,
  findImportBook,
  importSummary,
  missingImportBooks,
  parseTransactionImportFile,
} from "../importTransactionsExcel";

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
  const inMenu = useInToolbarMenu();
  const inputRef = useRef<HTMLInputElement>(null);
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { groups } = useGroupsList();
  const { mutate, ensureVouchers, snapshotFy } = useYearContext();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<TransactionImportRow[]>([]);
  const [issues, setIssues] = useState<TransactionImportIssue[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  /** Row numbers of entries that are already in the books. */
  const [repeats, setRepeats] = useState<Set<number>>(new Set());
  const [skipRepeats, setSkipRepeats] = useState(true);
  /** Account or ledger, picked for each new name (lower-case name → kind). */
  const [kindFor, setKindFor] = useState<Record<string, BookType>>({});

  if (fy.locked || fixedBook?.locked) {
    return null;
  }

  const groupName = (id: string) => groups.find((group) => group.id === id)?.name;
  const existingBooks = [
    ...accounts.map((book) => ({
      id: book.id,
      name: book.name,
      recordType: book.recordType as BookType,
      groupName: groupName(book.group),
    })),
    ...ledgers.map((book) => ({
      id: book.id,
      name: book.name,
      recordType: book.recordType as BookType,
      groupName: groupName(book.group),
    })),
  ];
  const missing = missingImportBooks(rows, existingBooks, fixedBook);
  // An older template may already say which kind it is.
  const pickedKind = (item: { name: string; type?: BookType }) => kindFor[item.name.toLowerCase()] ?? item.type ?? null;
  const setKinds = (names: string[], kind: BookType) =>
    setKindFor((prev) => ({ ...prev, ...Object.fromEntries(names.map((name) => [name.toLowerCase(), kind])) }));
  const readyCount = missing.filter((item) => pickedKind(item)).length;

  const reset = () => {
    setRows([]);
    setIssues([]);
    setMessage(null);
    setRepeats(new Set());
    setSkipRepeats(true);
    setKindFor({});
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };
  const close = () => {
    setOpen(false);
    reset();
  };

  const findRepeats = async (parsed: TransactionImportRow[]) => {
    // Importing needs the whole year anyway, so this adds no extra read.
    await ensureVouchers();
    const known = new Set((snapshotFy()?.transactions ?? []).map((entry) => duplicateKey(entry)));
    const bookOf = (name: string, type?: BookType) => {
      const found = findImportBook(name, type, existingBooks);
      return "book" in found ? found.book : undefined;
    };
    return new Set(
      parsed
        .filter((row) => {
          const primary = fixedBook ? { id: fixedBook.id, recordType: fixedBook.recordType } : bookOf(row.bookName, row.bookType);
          const secondary = bookOf(row.linkBookName, row.linkBookType);
          if (!primary || !secondary) {
            return false;
          }
          return known.has(
            duplicateKey({
              ...row,
              primaryBook: primary.id,
              primaryBookType: primary.recordType,
              secondaryBook: secondary.id,
              secondaryBookType: secondary.recordType,
            })
          );
        })
        .map((row) => row.rowNumber)
    );
  };

  const showProblem = (err: unknown, otherwise: string) => {
    setRows([]);
    setIssues([{ rowNumber: 0, message: err instanceof Error ? err.message : otherwise }]);
    setOpen(true);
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
      showProblem(err, "The Excel file could not be read.");
    } finally {
      setBusy(false);
    }
  };

  /**
   * Creates the new names in one save: accounts in "Imported Accounts", ledgers
   * in "Imported Ledgers" (made if needed). Move them to their real group later.
   */
  const createMissing = async () => {
    const ready = missing.filter((item) => pickedKind(item));
    if (ready.length === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      await mutate((draft) => {
        const holding = new Map<BookType, string>();
        const holdingGroup = (kind: BookType) => {
          const type = kind === "account-book" ? "Account" : "Ledger";
          const name = kind === "account-book" ? "Imported Accounts" : "Imported Ledgers";
          let id =
            holding.get(kind) ??
            groups.find((group) => group.type === type && group.name.toLowerCase() === name.toLowerCase())?.id;
          if (!id) {
            id = draft.createGroup({
              name,
              type,
              group: builtinGroupIdForType(type),
              summarize: false,
              description: "New books from an Excel import. Move each to its real group.",
            }).id;
          }
          holding.set(kind, id);
          return id;
        };
        ready.forEach((item) => {
          const kind = pickedKind(item)!;
          if (kind === "account-book") {
            draft.createAccount({ name: item.name, group: holdingGroup(kind), openDate: fireDate(fy.fyStart) });
          } else {
            draft.createLedger({ name: item.name, group: holdingGroup(kind) });
          }
        });
      });
      // Repeats can only be found once every book exists.
      setRepeats(await findRepeats(rows));
    } catch (err) {
      setMessage(err instanceof APIError ? err.message : "The books could not be created. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const resolveBook = (name: string, type: BookType | undefined, rowNumber: number) => {
    const found = findImportBook(name, type, existingBooks);
    if ("book" in found) return found.book;
    if ("ambiguous" in found) {
      throw new APIError(`Row ${rowNumber}: "${name}" is both an account and a ledger. Rename one of them.`);
    }
    throw new APIError(`Row ${rowNumber}: "${name}" is not a book yet.`);
  };

  const toImport = skipRepeats ? rows.filter((row) => !repeats.has(row.rowNumber)) : rows;
  const summary = toImport.length ? importSummary(toImport) : null;

  const importRows = async () => {
    setBusy(true);
    setMessage(null);
    try {
      let created = 0;
      await mutate((draft) => {
        toImport.forEach((row) => {
          const primary = fixedBook
            ? { id: fixedBook.id, recordType: fixedBook.recordType }
            : resolveBook(row.bookName, row.bookType, row.rowNumber);
          const secondary = resolveBook(row.linkBookName, row.linkBookType, row.rowNumber);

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

  const template = async () => {
    setBusy(true);
    try {
      await downloadTransactionImportTemplate(fireDate(fy.fyStart), existingBooks, fixedBook);
    } catch (err) {
      showProblem(err, "The template could not be made.");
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
      {inMenu ? (
        <>
          <ToolbarRow icon={<UploadFileOutlined />} label="Import Excel" disabled={busy} onClick={() => inputRef.current?.click()} />
          <ToolbarRow icon={<DescriptionOutlined />} label="Blank Excel template" disabled={busy} onClick={template} />
        </>
      ) : (
        <>
          <Tip title="Import entries from an Excel file">
            <Button
              size="small"
              variant="outlined"
              startIcon={<UploadFileOutlined />}
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              sx={{ height: 40, whiteSpace: "nowrap" }}
            >
              Import Excel
            </Button>
          </Tip>
          <Tip title="Download a blank Excel template with your books">
            <Button size="small" variant="outlined" disabled={busy} sx={{ height: 40, minWidth: 0, whiteSpace: "nowrap" }} onClick={template}>
              Excel template
            </Button>
          </Tip>
        </>
      )}

      <Dialog
        open={open}
        onClose={busy ? undefined : close}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Import transactions
          <CloseButton disabled={busy} onClick={close} />
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {fixedBook
                ? `Each row is posted on ${fixedBook.name}; Link Book is the other side. Import saves at once.`
                : "Each row becomes an entry between Book and Link Book. Import saves at once."}
            </Typography>
            {missing.length ? (
              <Box sx={tray}>
                <Box sx={{ px: 1, pt: 0.75, pb: 0.5 }}>
                  <Typography sx={{ ...heading, fontSize: 16.5 }}>
                    New books in this file ({missing.length})
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Say which is an account and which a ledger. They go in Imported Accounts / Imported Ledgers; move each to
                    its real group later with Edit. Or fix the names in Excel and choose the file again.
                  </Typography>
                  {missing.length > 1 ? (
                    <Stack direction="row" gap={0.75} sx={{ mt: 1, "&& > *": { bgcolor: "#fff" } }}>
                      <Button size="small" variant="outlined" onClick={() => setKinds(missing.map((item) => item.name), "account-book")}>
                        All accounts
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => setKinds(missing.map((item) => item.name), "ledger-book")}>
                        All ledgers
                      </Button>
                    </Stack>
                  ) : null}
                </Box>
                {missing.map((item) => (
                  <Stack key={item.name} direction="row" spacing={1} alignItems="center" sx={{ ...trayLine, pl: 1.25, pr: 0.75, py: 0.75 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 600, fontSize: 14 }}>{item.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Row{item.rows.length === 1 ? "" : "s"} {item.rows.slice(0, 5).join(", ")}
                        {item.rows.length > 5 ? ` and ${item.rows.length - 5} more` : ""}
                      </Typography>
                    </Box>
                    <ToggleButtonGroup
                      exclusive
                      size="small"
                      value={pickedKind(item)}
                      onChange={(_, value: BookType | null) => value && setKinds([item.name], value)}
                      aria-label={`Kind of ${item.name}`}
                    >
                      <ToggleButton value="account-book">Account</ToggleButton>
                      <ToggleButton value="ledger-book">Ledger</ToggleButton>
                    </ToggleButtonGroup>
                  </Stack>
                ))}
                <Stack direction="row" justifyContent="flex-end" sx={{ p: 0.5 }}>
                  <Button
                    variant="contained"
                    disabled={busy || readyCount === 0}
                    onClick={() => void createMissing()}
                  >
                    {readyCount ? `Create ${readyCount} book${readyCount === 1 ? "" : "s"}` : "Create books"}
                  </Button>
                </Stack>
              </Box>
            ) : null}
            {rows.length && !missing.length ? (
              <Alert severity="info">
                Ready to import {toImport.length} transaction
                {toImport.length === 1 ? "" : "s"}.
                {summary ? (
                  <Typography variant="body2">
                    {fireDateString(summary.from)} to {fireDateString(summary.to)} · DR {currency(summary.dr).trim()} · CR {currency(summary.cr).trim()}
                  </Typography>
                ) : null}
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
            variant="contained"
            disabled={busy || toImport.length === 0 || missing.length > 0}
            onClick={importRows}
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
