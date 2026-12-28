"use client";

import { currency, fireDate } from "@/schema-utils";
import { CircularProgress, DialogContent, DialogTitle } from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { useFYWatch } from "../../state";
import { tokens, tray, trayLine } from "../../theme/theme";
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
      <DialogTitle>
        Entry history
        <CloseButton onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        {loading && !history.length ? (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        ) : null}
        {!loading && !history.length ? (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
            Not changed since it was made. Edits from now on are kept here (the last 10).
          </Typography>
        ) : null}
        <Stack spacing="6px">
          {versions.map(({ title, version, newer }) => (
            <Box key={title} sx={{ ...tray, display: "flex", flexWrap: "wrap", "& > *": { flex: "1 1 auto" } }}>
              <Typography sx={{ flexBasis: "100%", px: "6px", pt: "3px", pb: "2px", fontWeight: 650, fontSize: 14 }}>{title}</Typography>
              {FIELDS.map(({ key, label }) => {
                const text = show(key, version[key]);
                const changed = newer !== undefined && text !== show(key, newer[key]);
                if (!text && !changed) return null;
                return (
                  <Box key={key} sx={{ ...trayLine, minWidth: 0, maxWidth: "100%", px: "10px", py: "5px", lineHeight: 1.3, ...(changed ? { boxShadow: `inset 0 0 0 2px ${tokens.earth}` } : null) }}>
                    <Box sx={{ fontSize: 12.5, color: "text.secondary" }}>{label}</Box>
                    <Box sx={{ fontSize: 14, fontWeight: changed ? 750 : 600, overflowWrap: "anywhere" }}>{text || "–"}</Box>
                  </Box>
                );
              })}
            </Box>
          ))}
        </Stack>
        {history.length ? (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
            With an edge: what was changed in the next edit.
          </Typography>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
