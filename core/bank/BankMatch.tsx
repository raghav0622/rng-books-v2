"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate, fireDateString, isWithinDays } from "@/schema-utils";
import { UploadFileOutlined } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { Box, Dialog, Stack, Typography } from "@/components/ui";
import { ReactNode, useMemo, useRef, useState } from "react";
import type { AccountBook } from "../account/_schema";
import { useFYWatch } from "../state";
import { alphabetical } from "../utils/sortOrder";
import type { BookEntry, BookType } from "../voucher/_schema";
import { useYearContext } from "../year/context";
import { matchStatement } from "./matchStatement";
import { buildBrs } from "./brs";
import { BrsView } from "./BrsView";
import { useCompanyWatch } from "../state";
import type { ParsedStatement } from "./parseStatement";
import { readStatementFile } from "./readStatementFile";

const sideColor = (type: "CR" | "DR") => (type === "CR" ? "success.main" : "error.main");
const signed = (type: "CR" | "DR", amount: number) =>
  `${type === "CR" ? "+" : "−"} ${currency(amount).trim()}`;

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>{title}</Typography>
      <Typography variant="caption" color="text.secondary">
        {hint}
      </Typography>
      <Box sx={{ mt: 0.75, border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
        {children}
      </Box>
    </Box>
  );
}

/** Computers: the boxes for the books stand under each other, and so do the amounts. */
const PICK = 320;
const AMOUNT = 116;

function Line({
  text,
  sub,
  right,
  color,
  start,
  pick,
}: {
  text: string;
  sub: string;
  right: ReactNode;
  color: string;
  start?: ReactNode;
  /** Beside the text; on phones under it. */
  pick?: ReactNode;
}) {
  return (
    <Box sx={{ px: 1, py: 0.75, "& + &": { borderTop: 1, borderColor: "divider" } }}>
      <Stack direction="row" alignItems="center" columnGap={0.75} sx={{ flexWrap: { xs: "wrap", sm: "nowrap" } }}>
        {start}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap title={text} sx={{ fontSize: 13, fontWeight: 600 }}>
            {text}
          </Typography>
          <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
            {sub}
          </Typography>
        </Box>
        {pick ? <Box sx={{ order: { xs: 1, sm: 0 }, width: { xs: "100%", sm: PICK }, mt: { xs: 0.75, sm: 0 }, flexShrink: 0 }}>{pick}</Box> : null}
        <Typography sx={{ minWidth: { sm: AMOUNT }, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", textAlign: "right", color }}>{right}</Typography>
      </Stack>
    </Box>
  );
}

/** Compare the bank's own statement with this account and add what is missing. */
export function BankMatchDialog({ account, onClose }: { account: AccountBook; onClose: () => void }) {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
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
  const bookOf = (id?: string | null) => books.find((book) => book.id === id) ?? null;

  const lines = useMemo(
    () =>
      (statement?.lines ?? []).filter((line) =>
        isWithinDays(line.date, fireDate(fy.fyStart), fireDate(fy.fyEnd))
      ),
    [statement, fy.fyStart, fy.fyEnd]
  );
  const outside = (statement?.lines.length ?? 0) - lines.length;
  const result = useMemo(
    () => matchStatement(lines, account.transactions as BookEntry[]),
    [lines, account.transactions]
  );

  const company = useCompanyWatch();
  const nameOf = (id?: string | null) =>
    [...fy.ledgers, ...fy.accounts].find((b) => b.id === id)?.name;
  const brs = useMemo(
    () =>
      buildBrs(lines, account.transactions as BookEntry[], result, (entry) =>
        [nameOf(entry.primaryBook === account.id ? entry.secondaryBook : entry.primaryBook), entry.particular, entry.reference ? "Ref " + entry.reference : null]
          .filter(Boolean)
          .join(" · ") || "Entry"
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, account.transactions, result]
  );

  const linkOf = (id: string) => links[id] ?? common;
  const ready = result.missing.filter((line) => !left[line.id] && bookOf(linkOf(line.id)));

  const pick = async (file?: File) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setBusy(true);
    setNote(null);
    try {
      const parsed = await readStatementFile(file);
      setStatement(parsed);
      setFileName(file.name);
      setLinks({});
      setLeft({});
      if (!parsed.lines.length) {
        setNote({ ok: false, text: "The table was found, but it has no transactions." });
      }
    } catch (error) {
      setStatement(null);
      setNote({ ok: false, text: error instanceof Error ? error.message : "This file could not be read." });
    } finally {
      setBusy(false);
    }
  };

  const addMissing = async () => {
    setBusy(true);
    setNote(null);
    const rows = ready.map((line) => ({ line, link: bookOf(linkOf(line.id))! }));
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

  const picker = (label: string, value: string | null, onChange: (id: string | null) => void) => (
    <Autocomplete
      size="small"
      options={books}
      groupBy={(option) => (option.recordType === "account-book" ? "Accounts" : "Ledgers")}
      getOptionLabel={(option) => option.name}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      value={bookOf(value)}
      onChange={(_, book) => onChange(book?.id ?? null)}
      renderInput={(params) => <TextField {...params} label={label} />}
    />
  );

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>
        Match bank statement
        <Typography variant="body2" color="text.secondary" noWrap>
          {account.name}
          {fileName ? ` · ${fileName}` : ""}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.txt,text/csv"
          hidden
          onChange={(event) => pick(event.target.files?.[0])}
        />
        <Stack spacing={2}>
          {note ? <Alert severity={note.ok ? "success" : "error"}>{note.text}</Alert> : null}
          {!statement ? (
            <Typography variant="body2" color="text.secondary">
              Download the statement from your bank as Excel or CSV and choose it here. The file is
              read on this device and is not uploaded. An entry matches when the amount is the same
              and the dates are at most 3 days apart.
            </Typography>
          ) : (
            <>
              <Box
                sx={{
                  display: "grid",
                  gap: 1,
                  gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" },
                }}
              >
                {[
                  ["Matched", result.matched.length],
                  ["Not in books", result.missing.length],
                  ["Amount differs", result.amountDiffers.length],
                  ["Not in bank", result.extra.length],
                ].map(([label, count]) => (
                  <Box key={label} sx={{ border: 1, borderColor: "divider", borderRadius: 2, px: 1.25, py: 0.75 }}>
                    <Typography sx={{ fontSize: 11.5, color: "text.secondary", fontWeight: 600 }}>{label}</Typography>
                    <Typography sx={{ fontSize: 19, fontWeight: 700 }}>{count}</Typography>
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

              {result.missing.length ? (
                <Section title="Not in your books" hint="Pick the other book for each line, then add them.">
                  {locked ? null : (
                    <Box sx={{ px: 1, pt: 1.5, pb: 1, borderBottom: 1, borderColor: "divider", bgcolor: "#FAF9F7" }}>
                      <Box sx={{ width: { sm: PICK }, ml: { sm: "auto" }, mr: { sm: `${AMOUNT + 6}px` } }}>
                        {picker("Same book for all", common, setCommon)}
                      </Box>
                    </Box>
                  )}
                  {result.missing.map((line) => (
                    <Line
                      key={line.id}
                      text={line.description || "No narration"}
                      sub={fireDateString(line.date)}
                      right={signed(line.type, line.amount)}
                      color={sideColor(line.type)}
                      start={
                        locked ? null : (
                          <Checkbox
                            size="small"
                            sx={{ p: 0.5 }}
                            checked={!left[line.id]}
                            inputProps={{ "aria-label": "Add this line" }}
                            onChange={() =>
                              setLeft((prev) => {
                                const next = { ...prev };
                                if (next[line.id]) delete next[line.id];
                                else next[line.id] = true;
                                return next;
                              })
                            }
                          />
                        )
                      }
                      pick={
                        locked || left[line.id]
                          ? null
                          : picker("Linked book", linkOf(line.id), (id) =>
                              setLinks((prev) => {
                                const next = { ...prev };
                                if (id) next[line.id] = id;
                                else delete next[line.id];
                                return next;
                              })
                            )
                      }
                    />
                  ))}
                </Section>
              ) : null}

              {result.amountDiffers.length ? (
                <Section title="Amount differs" hint="Probably the same payment with a typing mistake. Correct it with Edit on the entry.">
                  {result.amountDiffers.map(({ line, entry }) => (
                    <Line
                      key={line.id}
                      text={line.description || entry.particular || "No narration"}
                      sub={`${fireDateString(line.date)} · entry #${entry.serial}`}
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
                      text={entry.particular || [...fy.ledgers, ...fy.accounts].find((b) => b.id === entry.secondaryBook)?.name || "Entry"}
                      sub={`#${entry.serial} · ${fireDateString(entry.date)}`}
                      right={signed(entry.type, entry.amount)}
                      color={sideColor(entry.type)}
                    />
                  ))}
                </Section>
              ) : null}

              {lines.length && !result.missing.length && !result.extra.length && !result.amountDiffers.length ? (
                <Alert severity="success">Everything on this statement matches your books.</Alert>
              ) : null}

              {brs ? <BrsView brs={brs} account={account.name} company={company.name} /> : null}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button color="inherit" disabled={busy} onClick={onClose}>
          Close
        </Button>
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
            {ready.length ? `Add ${ready.length} ${ready.length === 1 ? "entry" : "entries"}` : "Pick a book first"}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
