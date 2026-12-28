"use client";

import { ToolbarRow, useInToolbarMenu } from "@/components/ToolbarMenu";
import { APIError } from "@/rng-resource";
import { currency, fireDate } from "@/schema-utils";
import { Add, DeleteOutline, EditOutlined, EventRepeatOutlined } from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import { Box, CloseButton, Dialog, IconButton, Stack, Tip, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { doc, updateDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import { useFirestore } from "@/core/firebase";
import { bookKind } from "../insights/classify";
import { useCompanyWatch, useFYWatch } from "../state";
import { tray, trayLine } from "../theme/theme";
import { alphabetical } from "../utils/sortOrder";
import { useYearContext } from "../year/context";
import { RecurringForm } from "./RecurringForm";
import { booksOfRecurring, postRecurring } from "./post";
import { RecurringEntry, defaultMonth, dueDate, isDueIn, monthsOfYear, nextDue, recurringVoucherId, repeatText, seenFromBank } from "./schedule";

/** An entry to repeat: its day tells the day and the month. */
export type RecurringPrefill = Pick<RecurringEntry, "primaryBook" | "secondaryBook" | "type" | "amount" | "particular" | "parts"> & { date: Date };

const STATUS_NOTE = {
  posted: "Already added",
  locked: "Book is locked",
  missing: "Edit to pick a book",
  due: "",
};

/** Rent, salary, EMI, LIC: set once, then add what a month has with one press. */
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
  const [draft, setDraft] = useState<Partial<RecurringEntry> | null>(() => {
    if (!prefill) return null;
    const { date, ...made } = prefill;
    const kindOf = (id: string) => {
      const its = fy.accounts.find((row) => row.id === id);
      return its && bookKind(its, fy.groups);
    };
    const entry = made.parts?.length ? made : seenFromBank(made, (id) => ["cash", "bank", "od"].includes(kindOf(id) ?? ""));
    return { ...entry, day: dayjs(date).date(), month: dayjs(date).month() + 1 };
  });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const books = useMemo(
    () => [...alphabetical(fy.accounts), ...alphabetical(fy.ledgers)],
    [fy.accounts, fy.ledgers]
  );
  const book = (id?: string | null) => books.find((row) => row.id === id);
  const monthName = months.find((m) => m.key === month)?.label ?? "";

  const statusOf = (item: RecurringEntry): keyof typeof STATUS_NOTE => {
    if (fy.transactionIds.includes(recurringVoucherId(item.id, month))) {
      return "posted";
    }
    const its = booksOfRecurring(item).map(book);
    if (its.some((row) => !row)) {
      return "missing";
    }
    return its.some((row) => row!.locked) ? "locked" : "due";
  };
  const now = items.filter((item) => isDueIn(item, month));
  const later = items.filter((item) => !isDueIn(item, month));
  const chosen = now.filter(
    (item) => statusOf(item) === "due" && !unticked.includes(item.id)
  );

  const run = async (job: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    try {
      setNote({ ok: true, text: await job() });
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

  const save = (item: RecurringEntry) =>
    run(async () => {
      await saveItems(
        items.some((row) => row.id === item.id) ? items.map((row) => (row.id === item.id ? item : row)) : [...items, item]
      );
      setDraft(null);
      return isDueIn(item, month) ? "Saved." : `Saved. It comes next on ${dayjs(nextDue(item, new Date())).format("D MMM YYYY")}.`;
    });

  const post = () =>
    run(async () => {
      await mutate((year) => chosen.forEach((item) => postRecurring(year, item, month)), {
        books: Array.from(new Set(chosen.flatMap(booksOfRecurring))),
      });
      return `${chosen.length} ${chosen.length === 1 ? "entry" : "entries"} added for ${monthName}.`;
    });

  const row = (item: RecurringEntry) => {
    const isNow = isDueIn(item, month);
    const status = statusOf(item);
    const others = item.parts?.length ? item.parts.map((part) => part.book) : [item.secondaryBook];
    const name = item.particular || book(item.secondaryBook)?.name || "Entry";
    return (
      <Stack
        key={item.id}
        direction="row"
        alignItems="center"
        sx={{ ...trayLine, pl: isNow ? 0.25 : 1.25, pr: 0.25, py: 0.5 }}
      >
        {isNow ? (
          <Checkbox
            size="small"
            disabled={status !== "due" || !!fy.locked}
            checked={status === "posted" || (status === "due" && !unticked.includes(item.id))}
            inputProps={{ "aria-label": name }}
            onChange={() =>
              setUnticked((list) =>
                list.includes(item.id) ? list.filter((id) => id !== item.id) : [...list, item.id]
              )
            }
          />
        ) : null}
        <Box sx={{ flex: 1, minWidth: 0, pl: isNow ? 0.5 : 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>
            {book(item.primaryBook)?.name ?? "Missing book"} · {others.map((id) => book(id)?.name ?? "Missing book").join(" + ")}
          </Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
            {[
              isNow ? dayjs(dueDate(month, item.day)).format("D MMM") : `Next on ${dayjs(nextDue(item, new Date())).format("D MMM YYYY")}`,
              (item.every ?? 1) > 1 ? repeatText(item) : null,
              item.type,
              item.particular,
              isNow || status === "missing" ? STATUS_NOTE[status] : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Box>
        <Typography sx={{ pl: 1, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap" }}>
          {currency(item.amount).trim()}
        </Typography>
        <Tip title="Edit">
          <span>
            <IconButton
              aria-label={`Edit ${name}`}
              disabled={busy}
              onClick={() => {
                setNote(null);
                setDraft(item);
              }}
              sx={{ width: 38, height: 40 }}
            >
              <EditOutlined sx={{ fontSize: 19 }} />
            </IconButton>
          </span>
        </Tip>
        <Tip title="Stop repeating (entries already added stay)">
          <span>
            <IconButton
              aria-label={`Stop repeating ${name}`}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await saveItems(items.filter((other) => other.id !== item.id));
                  return "Removed. Entries already added stay.";
                })
              }
              sx={{ width: 38, height: 40 }}
            >
              <DeleteOutline sx={{ fontSize: 19 }} />
            </IconButton>
          </span>
        </Tip>
      </Stack>
    );
  };
  const list = (rows: RecurringEntry[]) => <Box sx={tray}>{rows.map(row)}</Box>;

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {!draft ? "Repeating entries" : draft.id ? "Edit repeating entry" : "New repeating entry"}
        <CloseButton disabled={busy} onClick={onClose} />
      </DialogTitle>
      {draft ? (
        <>
          {note ? <Alert severity={note.ok ? "success" : "error"} sx={{ mx: 2.5 }}>{note.text}</Alert> : null}
          <RecurringForm start={draft} books={books} busy={busy} onSave={save} onBack={() => setDraft(null)} />
        </>
      ) : (
        <>
          <DialogContent>
            <Stack spacing={1.5} sx={{ pt: 0.5 }}>
              {note ? <Alert severity={note.ok ? "success" : "error"}>{note.text}</Alert> : null}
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
                  Nothing here yet. Add rent, salary, an EMI, LIC or school fees once. Then each time it is due you only press one
                  button.
                </Typography>
              ) : now.length ? (
                list(now)
              ) : (
                <Typography variant="body2" color="text.secondary">Nothing comes in {monthName}.</Typography>
              )}
              {later.length ? (
                <Box>
                  <Typography sx={{ mb: 0.5, fontSize: 13, color: "text.secondary" }}>In other months</Typography>
                  {list(later)}
                </Box>
              ) : null}
              <Button
                size="small"
                startIcon={<Add />}
                sx={{ alignSelf: "flex-start" }}
                disabled={busy}
                onClick={() => {
                  setNote(null);
                  setDraft({});
                }}
              >
                Add repeating entry
              </Button>
            </Stack>
          </DialogContent>
          {fy.locked ? null : (
            <DialogActions>
              <Button variant="contained" disabled={busy || chosen.length === 0} onClick={post}>
                {chosen.length
                  ? `Add ${chosen.length} ${chosen.length === 1 ? "entry" : "entries"}`
                  : "Nothing due"}
              </Button>
            </DialogActions>
          )}
        </>
      )}
    </Dialog>
  );
}

export function RecurringButton() {
  const [open, setOpen] = useState(false);
  const inMenu = useInToolbarMenu();
  return (
    <>
      {inMenu ? (
        <ToolbarRow icon={<EventRepeatOutlined />} label="Repeating entries" onClick={() => setOpen(true)} />
      ) : (
        <Tip title="Rent, EMI, LIC: add them when they are due">
          <Button size="small" variant="outlined" startIcon={<EventRepeatOutlined />} onClick={() => setOpen(true)} sx={{ height: 40, whiteSpace: "nowrap" }}>
            Repeating entries
          </Button>
        </Tip>
      )}
      {open ? <RecurringDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
