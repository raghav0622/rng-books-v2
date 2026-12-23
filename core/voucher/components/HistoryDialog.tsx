"use client";

import { currency, fireDate } from "@/schema-utils";
import { Close } from "@mui/icons-material";
import {
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { useFYWatch } from "../../state";
import { useYearContext } from "../../year/context";
import { BookEntry, EntryChange, Voucher } from "../_schema";

type Version = Omit<EntryChange, "at"> & { at?: Date };

const FIELDS: { key: keyof Version; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "amount", label: "Amount" },
  { key: "type", label: "Type" },
  { key: "primaryBook", label: "Book" },
  { key: "secondaryBook", label: "Linked book" },
  { key: "particular", label: "Narration" },
  { key: "reference", label: "Ref" },
];

const asText = (value: unknown) =>
  value instanceof Date || (value && typeof value === "object" && "toDate" in value)
    ? dayjs(fireDate(value as Date)).format("DD-MM-YY")
    : value === undefined || value === null || value === ""
      ? ""
      : String(value);

/** Every saved edit of one entry: what it was before, and when it changed. */
export function HistoryDialog({ entry, onClose }: { entry: Voucher | BookEntry; onClose: () => void }) {
  const fy = useFYWatch();
  const { getVoucher, ensureVoucher } = useYearContext();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    // History lives on the voucher, which a book page may not have read yet.
    void ensureVoucher(entry.id)
      .catch(() => undefined)
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [ensureVoucher, entry.id]);

  const voucher = getVoucher(entry.id) ?? (entry as Voucher);
  const name = (id?: string | null) =>
    id ? fy.accounts.find((b) => b.id === id)?.name ?? fy.ledgers.find((b) => b.id === id)?.name ?? "Deleted book" : "";
  const show = (key: keyof Version, value: unknown) =>
    key === "amount"
      ? currency(Number(value)).trim()
      : key === "primaryBook" || key === "secondaryBook"
        ? name(value as string)
        : asText(value);

  const current: Version = {
    amount: voucher.amount,
    date: fireDate(voucher.date),
    type: voucher.type,
    particular: voucher.particular,
    reference: voucher.reference,
    primaryBook: voucher.primaryBook,
    secondaryBook: voucher.secondaryBook,
  };
  const history = voucher.history ?? [];
  // Newest first: now, then each earlier version with the time it was replaced.
  const versions: { title: string; version: Version; newer?: Version }[] = [
    { title: "Now", version: current },
    ...history
      .map((change, index) => ({
        title: `Before the edit on ${dayjs(fireDate(change.at)).format("DD MMM YYYY, hh:mm A")}`,
        version: change as Version,
        newer: (history[index + 1] as Version | undefined) ?? current,
      }))
      .reverse(),
  ];

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 7 }}>
        Entry history
        <Tooltip title="Close">
          <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 16, top: 12 }}>
            <Close />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        {loading && !history.length ? (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        ) : null}
        {!loading && !history.length ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Not changed since it was made. Edits from now on are kept here (the last 10).
          </Typography>
        ) : null}
        <Stack spacing={1.5}>
          {versions.map(({ title, version, newer }) => (
            <Box key={title} sx={{ border: 1, borderColor: "divider", borderRadius: 2, px: 1.5, py: 1 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 13.5, mb: 0.5 }}>{title}</Typography>
              {FIELDS.map(({ key, label }) => {
                const text = show(key, version[key]);
                const changed = newer !== undefined && text !== show(key, newer[key]);
                if (!text && !changed) return null;
                return (
                  <Stack key={key} direction="row" spacing={1} sx={{ fontSize: 13.5, py: 0.15 }}>
                    <Box sx={{ width: 96, flexShrink: 0, color: "text.secondary" }}>{label}</Box>
                    <Box
                      sx={{
                        minWidth: 0,
                        overflowWrap: "anywhere",
                        fontWeight: changed ? 800 : 500,
                        bgcolor: changed ? "#FEF3C7" : "transparent",
                        px: changed ? 0.5 : 0,
                        borderRadius: 0.5,
                      }}
                    >
                      {text || "—"}
                    </Box>
                  </Stack>
                );
              })}
            </Box>
          ))}
        </Stack>
        {history.length ? (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
            Highlighted: what was changed in the next edit.
          </Typography>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
