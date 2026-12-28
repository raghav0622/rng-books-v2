"use client";

import { DateBox } from "@/components/DateBox";
import { Box, CloseButton, Dialog, Typography } from "@/components/ui";
import { fireDate } from "@/schema-utils";
import { PictureAsPdfOutlined, ShareOutlined } from "@mui/icons-material";
import { Alert, Button, Checkbox, CircularProgress, DialogActions, DialogContent, DialogTitle, FormControlLabel, TextField } from "@mui/material";
import dayjs from "dayjs";
import { useMemo, useRef, useState } from "react";
import type { InterestBook } from "../interest/InterestDialog";
import { makePdf, savePdf } from "../report-pdf/smallPdf";
import { useCompanyWatch, useFYWatch } from "../state";
import { tokens } from "../theme/theme";
import { inWords } from "../utils/amountInWords";
import { drCr, kindOfRecord, money } from "../utils/drcr";
import { remember, remembered } from "../utils/remembered";
import { shareFile } from "../utils/shareFile";
import { letterOf } from "./confirmation";

const PARTIES = "rng-books:letter-parties";
/** `name` when the letter should not say what the book is called ("Ravi (given)"). */
type Party = { name?: string; address: string; pan: string };

/** A letter with a party's balance, for it to sign and send back. */
export function ConfirmationDialog({ book, onClose }: { book: InterestBook; onClose: () => void }) {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const kind = kindOfRecord(book.recordType);
  const [fyStart, fyEnd] = [fireDate(fy.fyStart), fireDate(fy.fyEnd)];
  const partyKey = `${company.id}/${book.name}`;
  const [party, setParty] = useState<Party>(() => remembered<Record<string, Party>>(PARTIES)?.[partyKey] ?? { address: "", pan: "" });
  const name = party.name?.trim() || book.name;
  const [asOn, setAsOn] = useState(() => {
    const today = dayjs().startOf("day").toDate();
    return today > fyEnd ? fyEnd : today < fyStart ? fyStart : today;
  });
  const [entries, setEntries] = useState(true);
  const [busy, setBusy] = useState<"pdf" | "share" | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const made = useRef<{ key: string; file: File } | null>(null);

  const letter = useMemo(
    () =>
      letterOf(book.transactions.map((row) => ({ ...row, date: fireDate(row.date) })), {
        bookId: book.id,
        kind,
        asOn,
        nameOf: (id) => fy.accounts.find((row) => row.id === id)?.name ?? fy.ledgers.find((row) => row.id === id)?.name,
      }),
    [book, kind, asOn, fy.accounts, fy.ledgers]
  );
  const balance = money(letter.closing, kind);

  const file = async () => {
    const key = JSON.stringify([asOn, party, entries, letter]);
    if (made.current?.key === key) return made.current.file;
    remember(PARTIES, { ...remembered(PARTIES), [partyKey]: party });
    const pdf = await makePdf(`${name} balance ${dayjs(asOn).format("DD-MM-YYYY")}`, async () =>
      (await import("./LetterPdf")).LetterDocument({
        letter, kind, asOn, entries, from: fyStart, party: name, company: company.name, pan: company.panCard, address: party.address.trim(), partyPan: party.pan.trim().toUpperCase(),
      })
    );
    made.current = { key, file: pdf };
    return pdf;
  };
  const run = async (what: "pdf" | "share") => {
    setBusy(what);
    setNote(null);
    try {
      const pdf = await file();
      if (what === "pdf") return await savePdf(pdf);
      const text = `Balance confirmation of ${name} on ${dayjs(asOn).format("D MMM YYYY")}: ${balance}. Please check, sign and send it back.`;
      if ((await shareFile(pdf, text)) === "opened") {
        await savePdf(pdf);
        setNote({ ok: true, text: "Attach the file from your downloads in WhatsApp." });
      }
    } catch (error) {
      // Making it took longer than the phone lets a press count.
      const again = error instanceof DOMException && error.name === "NotAllowedError";
      setNote({ ok: again, text: again ? "The letter is ready. Press Share once more." : "The letter could not be made. Try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Balance confirmation
        <Typography noWrap sx={{ fontSize: 13, color: "text.secondary" }}>A letter for {name} to sign and send back</Typography>
        <CloseButton onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 1.75, px: 1.5, py: 1.25, border: 1, borderColor: "divider", borderRadius: "10px", bgcolor: tokens.soft }}>
          <Typography sx={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.25 }}>{balance}</Typography>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
            {!letter.closing ? "Nothing is due on either side" : drCr(letter.closing, kind) === "Dr" ? "They owe you this" : "You owe them this"}
            {letter.closing ? ` · ${inWords(letter.closing)}` : ""}
          </Typography>
        </Box>
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(2, minmax(0,1fr))" }}>
          <TextField size="small" label="Name on the letter" value={party.name ?? book.name} onChange={(event) => setParty({ ...party, name: event.target.value })} inputProps={{ maxLength: 80, autoComplete: "off" }} sx={{ gridColumn: "1 / -1" }} />
          <DateBox label="Balance on" value={asOn} onChange={setAsOn} min={fyStart} max={fyEnd} error={asOn < fyStart || dayjs(asOn).isAfter(fyEnd, "day") ? "Not in this year" : null} />
          <TextField size="small" label="Their PAN (optional)" value={party.pan} onChange={(event) => setParty({ ...party, pan: event.target.value.toUpperCase() })} inputProps={{ maxLength: 10, autoComplete: "off" }} />
          <TextField size="small" label="Their address (optional)" multiline minRows={2} value={party.address} onChange={(event) => setParty({ ...party, address: event.target.value })} sx={{ gridColumn: "1 / -1" }} />
        </Box>
        <FormControlLabel
          sx={{ mt: 0.5 }}
          control={<Checkbox size="small" checked={entries} onChange={(event) => setEntries(event.target.checked)} />}
          label={letter.lines.length === 1 ? "With its one entry" : `With all ${letter.lines.length} entries`}
        />
        {note ? <Alert severity={note.ok ? "info" : "error"} sx={{ mt: 1 }}>{note.text}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={!!busy} startIcon={busy === "share" ? <CircularProgress size={16} color="inherit" /> : <ShareOutlined />} onClick={() => void run("share")}>
          Share
        </Button>
        <Button variant="contained" disabled={!!busy} startIcon={busy === "pdf" ? <CircularProgress size={16} color="inherit" /> : <PictureAsPdfOutlined />} onClick={() => void run("pdf")}>
          Get the PDF
        </Button>
      </DialogActions>
    </Dialog>
  );
}
