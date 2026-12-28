"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDateString } from "@/schema-utils";
import { AttachFile, Close, DeleteOutline, PictureAsPdfOutlined } from "@mui/icons-material";
import {
  Alert,
  Box,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { Bill, BookEntry, Voucher } from "../voucher/_schema";
import { AttachmentButtons } from "./AttachmentPicker";
import { useEntryBills } from "./_api";
import { MAX_BILLS } from "./shrinkImage";

const messageOf = (error: unknown) =>
  error instanceof APIError ? error.message : "That did not work. Try again.";

function BillTile({
  bill,
  load,
  onRemove,
}: {
  bill: Bill;
  load: (bill: Bill) => Promise<string>;
  onRemove?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const billRef = useRef(bill);

  useEffect(() => {
    let live = true;
    loadRef.current(billRef.current).then(
      (value) => live && setUrl(value),
      (err) => live && setError(messageOf(err))
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
      <Box
        component={url ? "a" : "div"}
        {...(url ? { href: url, target: "_blank", rel: "noreferrer" } : {})}
        sx={{
          display: "grid",
          placeItems: "center",
          height: 150,
          bgcolor: "#F4F4F5",
          color: "text.secondary",
          p: 1,
        }}
      >
        {error ? (
          <Typography variant="caption" align="center">
            {error}
          </Typography>
        ) : !url ? (
          <CircularProgress size={20} />
        ) : bill.contentType === "application/pdf" ? (
          <PictureAsPdfOutlined sx={{ fontSize: 44 }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={bill.name}
            style={{ maxWidth: "100%", maxHeight: 134, objectFit: "contain" }}
          />
        )}
      </Box>
      <Stack direction="row" alignItems="center" sx={{ px: 1, py: 0.5 }}>
        <Typography noWrap variant="caption" sx={{ flex: 1, minWidth: 0 }}>
          {bill.name}
        </Typography>
        {onRemove ? (
          <Tooltip title="Remove">
            <IconButton size="small" aria-label={`Remove ${bill.name}`} onClick={onRemove}>
              <DeleteOutline fontSize="inherit" />
            </IconButton>
          </Tooltip>
        ) : null}
      </Stack>
    </Box>
  );
}

/** Photos and PDFs of one entry. */
export function BillsDialog({
  entry,
  readOnly,
  onClose,
}: {
  entry: Voucher | BookEntry;
  readOnly?: boolean;
  onClose: () => void;
}) {
  const { bills, add, remove, url } = useEntryBills(entry);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  // One after another, so each file is on the entry before the next is sent.
  const addAll = async (files: File[]) => {
    const room = MAX_BILLS - bills.length;
    for (const file of files.slice(0, room)) await add(file);
    if (files.length > room) throw new APIError(`An entry can have ${MAX_BILLS} attachments.`);
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Attachments
        <Typography variant="body2" color="text.secondary">
          {fireDateString(entry.date)} · {currency(entry.amount).trim()}
          {entry.particular ? ` · ${entry.particular}` : ""}
        </Typography>
      </DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} disabled={busy} sx={{ position: "absolute", right: 10, top: 10 }}>
        <Close />
      </IconButton>
      <DialogContent>
        <Stack spacing={1.5}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {bills.length ? (
            <Box
              sx={{
                display: "grid",
                gap: 1,
                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              }}
            >
              {bills.map((bill) => (
                <BillTile
                  key={bill.path}
                  bill={bill}
                  load={url}
                  onRemove={readOnly || busy ? undefined : () => run(() => remove(bill))}
                />
              ))}
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Nothing attached yet. Add a photo or a PDF of the bill, receipt or cheque.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      {readOnly ? null : (
        <DialogActions>
          <AttachmentButtons
            variant="contained"
            icon={busy ? <CircularProgress size={16} color="inherit" /> : <AttachFile />}
            label={busy ? "Sending…" : "Add attachment"}
            disabled={busy || bills.length >= MAX_BILLS}
            onPick={(files) => void run(() => addAll(files))}
          />
        </DialogActions>
      )}
    </Dialog>
  );
}
