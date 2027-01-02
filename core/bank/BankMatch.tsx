"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate, fireDateString, isWithinDays } from "@/schema-utils";
import { UploadFileOutlined } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { ReactNode, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AccountBook } from "../account/_schema";
import { deviceDb } from "../device/deviceDb";
import { useFYWatch } from "../state";
import { figure, tray, trayLine } from "../theme/theme";
import { GREEN_LIGHT, tokens } from "../theme/tokens";
import { alphabetical } from "../utils/sortOrder";
import type { BookEntry, BookType } from "../voucher/_schema";
import { type Joined, joinSplits } from "../voucher/split";
import type { EntryBook } from "../voucher/components/useEntryForm";
import { useYearContext } from "../year/context";
import { type MatchResult, matchStatement } from "./matchStatement";
import { buildBrs } from "./brs";
import { BrsView } from "./BrsView";
import { MissingLines, sideColor, signed } from "./MissingLines";
import { useCompanyWatch } from "../state";
import { balanceBreaks, oldestFirst, type ParsedStatement } from "./parseStatement";
import { PasswordNeeded } from "./pdfText";
import { readStatementFile } from "./readStatementFile";
import { Example, examplesFrom, suggestBooks } from "./suggestBooks";

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{title}</Typography>
      <Typography sx={{ fontSize: 12.5, lineHeight: 1.4, color: "text.secondary" }}>{hint}</Typography>
      <Box sx={{ ...tray, mt: 0.75 }}>{children}</Box>
    </Box>
  );
}

function Line({ text, sub, right, color }: { text: string; sub: string; right: ReactNode; color: string }) {
  return (
    <Stack direction="row" alignItems="center" columnGap={0.75} sx={{ ...trayLine, px: 1.25, py: 0.75 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap title={text} sx={{ fontSize: 13.5, fontWeight: 600 }}>
          {text}
        </Typography>
        <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
          {sub}
        </Typography>
      </Box>
      <Typography sx={{ ...figure, fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", textAlign: "right", color }}>{right}</Typography>
    </Stack>
  );
}

type AccountEntry = Joined<BookEntry>;
/** A split payment is one line at the bank and several entries here. */
const partsOf = (entry: AccountEntry) => entry.parts ?? [entry];

/** What needs no book: amounts that differ, and entries the bank does not show. */
const OtherLines = memo(function OtherLines({ result, namesOf }: { result: MatchResult<AccountEntry>; namesOf: (entry: AccountEntry) => string }) {
  return (
    <>
      {result.amountDiffers.length ? (
        <Section title="Amount differs" hint="Probably the same payment with a typing mistake. Correct it with Edit on the entry.">
          {result.amountDiffers.map(({ line, entry }) => (
            <Line
              key={line.id}
              text={line.description || entry.particular || "No narration"}
              sub={`${fireDateString(line.date)} · ${entry.parts ? "entries" : "entry"} ${partsOf(entry).map((part) => "#" + part.serial).join(", ")}`}
              right={
                <>
                  Bank {currency(line.amount).trim()}
                  <br />
                  Books {currency(entry.amount).trim()}
                </>
              }
              color="text.primary"
            />
          ))}
        </Section>
      ) : null}
      {result.extra.length ? (
        <Section title="Not on the bank statement" hint="In your books for these dates, but the bank does not show them.">
          {result.extra.map((entry) => (
            <Line
              key={entry.id}
              text={entry.particular || namesOf(entry) || "Entry"}
              sub={`${partsOf(entry).map((part) => "#" + part.serial).join(", ")} · ${fireDateString(entry.date)}`}
              right={signed(entry.type, entry.amount)}
              color={sideColor(entry.type)}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
});

const isCash = (book: { name: string; group: string; recordType: string }, groupName?: string) =>
  book.recordType === "account-book" && (/cash.?in.?hand/i.test(groupName ?? "") || /\bcash\b/i.test(book.name));

/** Compare the bank's own statement with this account and add what is missing. */
export function BankMatchDialog({ account, onClose }: { account: AccountBook; onClose: () => void }) {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  /** A locked PDF waits for its password, which is used once and not kept. */
  const [closed, setClosed] = useState<{ file: File; wrong: boolean } | null>(null);
  const [password, setPassword] = useState("");
  /** Books picked by hand. */
  const [links, setLinks] = useState<Record<string, string>>({});
  const [common, setCommon] = useState<string | null>(null);
  const [left, setLeft] = useState<Record<string, true>>({});

  const locked = !!fy.locked || !!account.locked;
  const books = useMemo(
    () =>
      [...alphabetical(fy.ledgers), ...alphabetical(fy.accounts)].filter(
        (book) => book.id !== account.id && !book.locked
      ),
    [fy.accounts, fy.ledgers, account.id]
  );

  const lines = useMemo(
    () =>
      (statement?.lines ?? []).filter((line) =>
        isWithinDays(line.date, fireDate(fy.fyStart), fireDate(fy.fyEnd))
      ),
    [statement, fy.fyStart, fy.fyEnd]
  );
  const outside = (statement?.lines.length ?? 0) - lines.length;
  const result = useMemo(
    () => matchStatement<AccountEntry>(lines, joinSplits(account.transactions as BookEntry[])),
    [lines, account.transactions]
  );

  const company = useCompanyWatch();
  const namesOf = useCallback(
    (entry: AccountEntry) => {
      const books = [...fy.ledgers, ...fy.accounts];
      const names = partsOf(entry).map((part) => books.find((book) => book.id === (part.primaryBook === account.id ? part.secondaryBook : part.primaryBook))?.name);
      return Array.from(new Set(names.filter(Boolean))).join(" + ");
    },
    [account.id, fy.accounts, fy.ledgers]
  );
  const brs = useMemo(
    () =>
      buildBrs<AccountEntry>(lines, account.transactions as BookEntry[], result, (entry) =>
        [namesOf(entry), entry.particular, entry.reference ? "Ref " + entry.reference : null].filter(Boolean).join(" · ") || "Entry"
      ),
    [lines, account.transactions, namesOf, result]
  );

  // Last year's entries of this account, when they are on this device: in April this year has none yet.
  const [lastYear, setLastYear] = useState<Example[]>([]);
  const before = [...company.fy].filter((year) => fireDate(year.fyEnd) < fireDate(fy.fyStart)).sort((a, b) => +fireDate(b.fyEnd) - +fireDate(a.fyEnd))[0]?.id;
  useEffect(() => {
    if (!before) return;
    let here = true;
    const name = `rows/${before}/${account.id}`;
    void deviceDb.read([name]).then((found) => {
      const rows = (found.get(name) as { rows?: BookEntry[] } | undefined)?.rows;
      if (here && Array.isArray(rows)) setLastYear(examplesFrom(rows, account.id));
    });
    return () => void (here = false);
  }, [account.id, before]);

  const examples = useMemo(
    () => [...lastYear, ...fy.accounts.flatMap((book) => examplesFrom(book.transactions as BookEntry[], book.id))],
    [fy.accounts, lastYear]
  );
  const suggested = useMemo(() => {
    const groups = new Map(fy.groups.map((group) => [group.id, group.name]));
    const names = books.map((book) => ({ id: book.id, name: book.name, cash: isCash(book, groups.get(book.group)) }));
    return suggestBooks(result.missing, examples, names, links);
  }, [books, examples, fy.groups, links, result.missing]);
  const wrongLines = useMemo(() => balanceBreaks(statement?.lines ?? []), [statement]);

  const bookOf = useCallback(
    (lineId: string) => (books.find((book) => book.id === (links[lineId] ?? suggested[lineId]?.book ?? common)) as EntryBook | undefined) ?? null,
    [books, common, links, suggested]
  );
  const ready = result.missing.filter((line) => !left[line.id] && bookOf(line.id));

  const pick = async (file?: File, secret?: string) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setBusy(true);
    setNote(null);
    try {
      const parsed = await readStatementFile(file, secret);
      setStatement(parsed);
      setClosed(null);
      setPassword("");
      setFileName(file.name);
      setLinks({});
      setLeft({});
      if (!parsed.lines.length) {
        setNote({ ok: false, text: "The table was found, but it has no transactions." });
      }
    } catch (error) {
      setStatement(null);
      setFileName(file.name);
      if (error instanceof PasswordNeeded) return setClosed({ file, wrong: error.wrong });
      setClosed(null);
      setNote({ ok: false, text: error instanceof Error ? error.message : "This file could not be read." });
    } finally {
      setBusy(false);
    }
  };

  const addMissing = async () => {
    setBusy(true);
    setNote(null);
    const adding = new Set(ready.map((line) => line.id));
    const rows = oldestFirst(statement?.lines ?? []).filter((line) => adding.has(line.id)).map((line) => ({ line, link: bookOf(line.id)! }));
    try {
      await mutate(
        (draft) => {
          rows.forEach(({ line, link }) =>
            draft.createSimpleVoucher({
              amount: line.amount,
              type: line.type,
              date: line.date,
              particular: line.description || undefined,
              primaryBook: account.id,
              primaryBookType: "account-book",
              secondaryBook: link.id,
              secondaryBookType: link.recordType as BookType,
            })
          );
        },
        { books: Array.from(new Set([account.id, ...rows.map((row) => row.link.id)])) }
      );
      setNote({ ok: true, text: `${rows.length} ${rows.length === 1 ? "entry" : "entries"} added.` });
    } catch (error) {
      setNote({
        ok: false,
        text: error instanceof APIError ? error.message : "The entries could not be saved. Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth={statement ? "md" : "sm"}>
      <DialogTitle>
        Match bank statement
        <Typography variant="body2" color="text.secondary" noWrap>
          {account.name}
          {fileName ? ` · ${fileName}` : ""}
        </Typography>
        <CloseButton disabled={busy} onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,.txt,application/pdf,text/csv"
          hidden
          onChange={(event) => pick(event.target.files?.[0])}
        />
        <Stack spacing={2}>
          {note ? <Alert severity={note.ok ? "success" : "error"}>{note.text}</Alert> : null}
          {closed ? (
            <Box
              component="form"
              onSubmit={(event: React.FormEvent) => {
                event.preventDefault();
                if (password) void pick(closed.file, password);
              }}
            >
              <Typography variant="body2" sx={{ mb: 1.25 }}>
                This PDF has a password. Type the one your bank told you: it opens the file on this device and is not kept.
              </Typography>
              <Stack direction="row" spacing={1} alignItems="flex-start">
                <TextField
                  autoFocus
                  size="small"
                  type="password"
                  label="PDF password"
                  autoComplete="off"
                  value={password}
                  disabled={busy}
                  error={closed.wrong}
                  helperText={closed.wrong ? "That password does not open this file." : undefined}
                  onChange={(event) => setPassword(event.target.value)}
                  sx={{ width: 260 }}
                />
                <Button type="submit" variant="contained" disabled={busy || !password}>
                  Open
                </Button>
              </Stack>
            </Box>
          ) : !statement ? (
            <Typography variant="body2" color="text.secondary">
              Download the statement from your bank as PDF, Excel or CSV and choose it here. The file is
              read on this device and is not uploaded. An entry matches when the amount is the same
              and the dates are at most 3 days apart. For what is missing, the other book is filled in
              from your earlier entries: you check it and press Add.
            </Typography>
          ) : (
            <>
              <Box
                sx={{ display: "grid", gap: "4px", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" } }}
              >
                {[
                  ["Matched", result.matched.length],
                  ["Not in books", result.missing.length],
                  ["Amount differs", result.amountDiffers.length],
                  ["Not in bank", result.extra.length],
                ].map(([label, count]) => (
                  <Box key={label} sx={{ borderRadius: "14px", px: 1.5, py: 1, bgcolor: label === "Matched" && count ? GREEN_LIGHT : tokens.soft }}>
                    <Typography sx={{ fontSize: 12.5, color: "text.secondary", fontWeight: 600 }}>{label}</Typography>
                    <Typography sx={{ ...figure, fontSize: 24, fontWeight: 750, lineHeight: 1.15 }}>{count}</Typography>
                  </Box>
                ))}
              </Box>
              {outside > 0 ? (
                <Alert severity="info">
                  {outside} {outside === 1 ? "line is" : "lines are"} outside FY {fy.name} and not compared.
                </Alert>
              ) : null}
              {statement.skipped.length ? (
                <Alert severity="warning">
                  Could not read {statement.skipped.length === 1 ? "row" : "rows"}{" "}
                  {statement.skipped.slice(0, 10).join(", ")}
                  {statement.skipped.length > 10 ? "…" : ""} of the file. Check them by hand.
                </Alert>
              ) : null}

              {wrongLines.length ? (
                <Alert severity="warning">
                  The bank&apos;s balance does not add up on {wrongLines.length === 1 ? "one line" : `${wrongLines.length} lines`} ({wrongLines.slice(0, 6).map((line) => fireDateString(line.date)).join(", ")}
                  {wrongLines.length > 6 ? "…" : ""}). Compare the amounts there with the file before you add them.
                </Alert>
              ) : null}

              {result.missing.length ? (
                <MissingLines
                  key={fileName}
                  lines={result.missing}
                  accountId={account.id}
                  entries={account.transactions as BookEntry[]}
                  books={books as EntryBook[]}
                  suggested={suggested}
                  bookOf={bookOf}
                  links={links}
                  left={left}
                  common={common}
                  locked={locked}
                  onLinks={setLinks}
                  onLeft={setLeft}
                  onCommon={setCommon}
                />
              ) : null}

              <OtherLines result={result} namesOf={namesOf} />

              {lines.length && !result.missing.length && !result.extra.length && !result.amountDiffers.length ? (
                <Alert severity="success">Everything on this statement matches your books.</Alert>
              ) : null}

              {brs ? <BrsView brs={brs} account={account.name} company={company.name} /> : null}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button
          variant={statement ? "outlined" : "contained"}
          startIcon={<UploadFileOutlined />}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {statement ? "Another file" : "Choose file"}
        </Button>
        {statement && !locked && result.missing.length ? (
          <Button variant="contained" disabled={busy || !ready.length} onClick={addMissing}>
            {ready.length
              ? `Add ${ready.length} ${ready.length === 1 ? "entry" : "entries"}`
              : result.missing.every((line) => left[line.id])
                ? "Tick a line first"
                : "Choose a book first"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
