"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate } from "@/schema-utils";
import { Add, DeleteOutline, EditOutlined, EventRepeatOutlined } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { doc, updateDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import { useFirestore } from "reactfire";
import { v4 as uuidv4 } from "uuid";
import { useCompanyWatch, useFYWatch } from "../state";
import { drCr, kindOfRecord } from "../utils/drcr";
import { alphabetical } from "../utils/sortOrder";
import { BookType } from "../voucher/_schema";
import { useYearContext } from "../year/context";
import {
  RecurringEntry,
  defaultMonth,
  dueDate,
  monthsOfYear,
  recurringVoucherId,
} from "./schedule";

type Draft = {
  id?: string;
  primaryBook: string | null;
  secondaryBook: string | null;
  type: "CR" | "DR";
  amount: string;
  particular: string;
  day: string;
};

export type RecurringPrefill = {
  primaryBook: string;
  secondaryBook: string;
  type: "CR" | "DR";
  amount: number;
  particular?: string | null;
  date: Date;
};

const EMPTY: Draft = {
  primaryBook: null,
  secondaryBook: null,
  type: "DR",
  amount: "",
  particular: "",
  day: "1",
};

const STATUS_NOTE = {
  posted: " · Already added",
  locked: " · Book is locked",
  missing: " · Edit to pick a book",
  due: "",
};

/** Rent, salary, EMI: set once, then post a month's entries with one click. */
export function RecurringDialog({
  onClose,
  prefill,
}: {
  onClose: () => void;
  prefill?: RecurringPrefill;
}) {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const db = useFirestore();
  const { mutate } = useYearContext();
  const items = company.recurring ?? [];
  const months = useMemo(
    () => monthsOfYear(fireDate(fy.fyStart), fireDate(fy.fyEnd)),
    [fy.fyStart, fy.fyEnd]
  );
  const [month, setMonth] = useState(() => defaultMonth(months));
  const [unticked, setUnticked] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(
    prefill
      ? {
          primaryBook: prefill.primaryBook,
          secondaryBook: prefill.secondaryBook,
          type: prefill.type,
          amount: String(prefill.amount),
          particular: prefill.particular ?? "",
          day: String(dayjs(fireDate(prefill.date)).date()),
        }
      : null
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const books = useMemo(
    () => [...alphabetical(fy.accounts), ...alphabetical(fy.ledgers)],
    [fy.accounts, fy.ledgers]
  );
  const book = (id?: string | null) => books.find((row) => row.id === id);

  const statusOf = (item: RecurringEntry): keyof typeof STATUS_NOTE => {
    if (fy.transactionIds.includes(recurringVoucherId(item.id, month))) {
      return "posted";
    }
    const one = book(item.primaryBook);
    const two = book(item.secondaryBook);
    if (!one || !two) {
      return "missing";
    }
    return one.locked || two.locked ? "locked" : "due";
  };
  const chosen = items.filter(
    (item) => statusOf(item) === "due" && !unticked.includes(item.id)
  );

  const run = async (job: () => Promise<string | null>) => {
    setBusy(true);
    setNote(null);
    try {
      const text = await job();
      if (text) {
        setNote({ ok: true, text });
      }
    } catch (error) {
      setNote({
        ok: false,
        text: error instanceof APIError ? error.message : "That could not be saved. Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const saveItems = (next: RecurringEntry[]) =>
    updateDoc(doc(db, "company", company.id), { recurring: next });

  const day = Number(draft?.day);
  const draftReady =
    !!draft?.primaryBook &&
    !!draft.secondaryBook &&
    draft.primaryBook !== draft.secondaryBook &&
    Number(draft.amount) > 0 &&
    Number.isInteger(day) &&
    day >= 1 &&
    day <= 31;

  const saveDraft = () =>
    run(async () => {
      if (!draft || !draftReady) {
        return null;
      }
      const item: RecurringEntry = {
        id: draft.id ?? uuidv4(),
        primaryBook: draft.primaryBook!,
        secondaryBook: draft.secondaryBook!,
        type: draft.type,
        amount: Number(draft.amount),
        particular: draft.particular.trim() || null,
        day,
      };
      await saveItems(
        draft.id ? items.map((row) => (row.id === item.id ? item : row)) : [...items, item]
      );
      setDraft(null);
      return "Saved.";
    });

  const post = () =>
    run(async () => {
      await mutate(
        (year) => {
          chosen.forEach((item) => {
            year.createSimpleVoucher(
              {
                amount: item.amount,
                type: item.type,
                particular: item.particular ?? undefined,
                date: dueDate(month, item.day),
                primaryBook: item.primaryBook,
                primaryBookType: book(item.primaryBook)!.recordType as BookType,
                secondaryBook: item.secondaryBook,
                secondaryBookType: book(item.secondaryBook)!.recordType as BookType,
              },
              recurringVoucherId(item.id, month)
            );
          });
        },
        {
          books: Array.from(
            new Set(chosen.flatMap((item) => [item.primaryBook, item.secondaryBook]))
          ),
        }
      );
      const label = months.find((m) => m.key === month)?.label ?? "";
      return `${chosen.length} ${chosen.length === 1 ? "entry" : "entries"} added for ${label}.`;
    });

  const bookField = (label: string, key: "primaryBook" | "secondaryBook") => (
    <Autocomplete
      options={books}
      groupBy={(option) => (option.recordType === "account-book" ? "Accounts" : "Ledgers")}
      getOptionLabel={(option) => option.name}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      value={book(draft?.[key]) ?? null}
      onChange={(_, value) => setDraft((d) => d && { ...d, [key]: value?.id ?? null })}
      renderInput={(params) => <TextField {...params} size="small" label={label} />}
    />
  );

  const form = draft ? (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" },
        }}
      >
        {bookField("Book", "primaryBook")}
        {bookField("Linked book", "secondaryBook")}
        <TextField
          size="small"
          type="number"
          label="Amount"
          inputProps={{ inputMode: "decimal" }}
          value={draft.amount}
          onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
        />
        <Stack direction="row" spacing={1.5}>
          <TextField
            select
            size="small"
            label="Type"
            value={draft.type}
            sx={{ flex: 1 }}
            onChange={(e) => setDraft({ ...draft, type: e.target.value as "CR" | "DR" })}
          >
            <MenuItem value="DR">DR</MenuItem>
            <MenuItem value="CR">CR</MenuItem>
          </TextField>
          <TextField
            size="small"
            type="number"
            label="Day of month"
            value={draft.day}
            sx={{ flex: 1 }}
            inputProps={{ min: 1, max: 31, inputMode: "numeric" }}
            onChange={(e) => setDraft({ ...draft, day: e.target.value })}
          />
        </Stack>
      </Box>
      <TextField
        size="small"
        label="Narration (optional)"
        value={draft.particular}
        onChange={(e) => setDraft({ ...draft, particular: e.target.value })}
      />
      {draft.primaryBook ? (
        <Typography variant="caption" color="text.secondary">
          {book(draft.primaryBook)?.name} {draft.type === "DR" ? "goes down" : "goes up"} by this
          amount (
          {drCr(draft.type === "CR" ? 1 : -1, kindOfRecord(book(draft.primaryBook)?.recordType))}{" "}
          side).{day > 28 ? " In shorter months the last day is used." : ""}
        </Typography>
      ) : null}
    </Stack>
  ) : null;

  const row = (item: RecurringEntry) => {
    const status = statusOf(item);
    return (
      <Stack
        key={item.id}
        direction="row"
        alignItems="center"
        spacing={0.5}
        sx={{ px: 0.5, py: 0.5, "& + &": { borderTop: 1, borderColor: "divider" } }}
      >
        <Checkbox
          size="small"
          disabled={status !== "due" || !!fy.locked}
          checked={status === "posted" || (status === "due" && !unticked.includes(item.id))}
          inputProps={{
            "aria-label": item.particular || book(item.secondaryBook)?.name || "Entry",
          }}
          onChange={() =>
            setUnticked((list) =>
              list.includes(item.id) ? list.filter((id) => id !== item.id) : [...list, item.id]
            )
          }
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3 }}>
            {book(item.primaryBook)?.name ?? "Missing book"} ·{" "}
            {book(item.secondaryBook)?.name ?? "Missing book"}
          </Typography>
          <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
            {dayjs(dueDate(month, item.day)).format("DD MMM")} · {item.type}
            {item.particular ? " · " + item.particular : ""}
            {STATUS_NOTE[status]}
          </Typography>
        </Box>
        <Typography sx={{ fontSize: 13.5, fontWeight: 800, whiteSpace: "nowrap" }}>
          {currency(item.amount).trim()}
        </Typography>
        <Tooltip title="Edit">
          <span>
            <IconButton
              size="small"
              aria-label="Edit monthly entry"
              disabled={busy}
              onClick={() => {
                setNote(null);
                setDraft({
                  ...item,
                  amount: String(item.amount),
                  particular: item.particular ?? "",
                  day: String(item.day),
                });
              }}
            >
              <EditOutlined fontSize="inherit" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Stop repeating (posted entries stay)">
          <span>
            <IconButton
              size="small"
              aria-label="Stop repeating"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await saveItems(items.filter((other) => other.id !== item.id));
                  return "Removed. Entries already posted stay.";
                })
              }
            >
              <DeleteOutline fontSize="inherit" />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    );
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Monthly entries</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 0.5 }}>
          {note ? <Alert severity={note.ok ? "success" : "error"}>{note.text}</Alert> : null}
          {form ?? (
            <>
              <TextField
                select
                size="small"
                label="Month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setNote(null);
                }}
              >
                {months.map((m) => (
                  <MenuItem key={m.key} value={m.key}>
                    {m.label}
                  </MenuItem>
                ))}
              </TextField>
              {items.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Nothing here yet. Add rent, salary or an EMI once; each month you only press one
                  button.
                </Typography>
              ) : (
                <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
                  {items.map(row)}
                </Box>
              )}
              <Button
                size="small"
                startIcon={<Add />}
                sx={{ alignSelf: "flex-start" }}
                disabled={busy}
                onClick={() => {
                  setNote(null);
                  setDraft(EMPTY);
                }}
              >
                Add monthly entry
              </Button>
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {draft ? (
          <>
            <Button color="inherit" disabled={busy} onClick={() => setDraft(null)}>
              Back
            </Button>
            <Button variant="contained" disabled={busy || !draftReady} onClick={saveDraft}>
              Save
            </Button>
          </>
        ) : (
          <>
            <Button color="inherit" disabled={busy} onClick={onClose}>
              Close
            </Button>
            {fy.locked ? null : (
              <Button variant="contained" disabled={busy || chosen.length === 0} onClick={post}>
                {chosen.length
                  ? `Add ${chosen.length} ${chosen.length === 1 ? "entry" : "entries"}`
                  : "Nothing due"}
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export function RecurringButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip title="Rent, salary, EMI: post every month">
        <Button
          size="small"
          variant="outlined"
          startIcon={<EventRepeatOutlined />}
          onClick={() => setOpen(true)}
          sx={{ height: 34, whiteSpace: "nowrap" }}
        >
          Monthly entries
        </Button>
      </Tooltip>
      {open ? <RecurringDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
