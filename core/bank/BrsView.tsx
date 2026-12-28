"use client";

import { currency } from "@/schema-utils";
import { PictureAsPdfOutlined } from "@mui/icons-material";
import { Alert, Button, CircularProgress } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { useState } from "react";
import type { Brs, BrsItem } from "./brs";

const money = (value: number) => currency(Math.abs(value)).trim();
const drCr = (value: number) => `${money(value)} ${value >= 0 ? "Dr" : "Cr"}`;

export type BrsPart = { title: string; sign: 1 | -1; items: BrsItem[] };

export function brsParts(brs: Brs): BrsPart[] {
  return [
    { title: "Add: cheques issued, not yet presented", sign: 1 as const, items: brs.notPresented },
    { title: "Less: deposits not yet credited by the bank", sign: -1 as const, items: brs.notCredited },
    { title: "Add: credited by the bank, not in books", sign: 1 as const, items: brs.bankCredits },
    { title: "Less: debited by the bank, not in books", sign: -1 as const, items: brs.bankDebits },
    { title: "Amount differs (bank − books)", sign: 1 as const, items: brs.differences },
  ].filter((part) => part.items.length);
}

async function downloadPdf(brs: Brs, account: string, company: string) {
  const [{ Font, pdf }, { BrsDocument }, saver] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./BrsPdf"),
    import("file-saver"),
  ]);
  Font.register({
    family: "Roboto",
    fonts: [
      { src: `${window.location.origin}/font-Roboto/Roboto-Medium.ttf`, fontWeight: "normal" },
      { src: `${window.location.origin}/font-Roboto/Roboto-Black.ttf`, fontWeight: "bold" },
    ],
  });
  const blob = await pdf(BrsDocument({ brs, account, company, parts: brsParts(brs) })).toBlob();
  const saveAs = (saver as { saveAs?: typeof import("file-saver").saveAs }).saveAs ?? saver.default.saveAs;
  saveAs(blob, `BRS ${account} ${dayjs(brs.asOn).format("DD-MM-YYYY")}.pdf`);
}

/** Bank reconciliation statement on the statement's last date. */
export function BrsView({ brs, account, company }: { brs: Brs; account: string; company: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const parts = brsParts(brs);

  const row = (label: string, value: string, strong = false) => (
    <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ py: 0.4, fontSize: 13.5, fontWeight: strong ? 800 : 500 }}>
      <Box sx={{ minWidth: 0 }}>{label}</Box>
      <Box sx={{ whiteSpace: "nowrap" }}>{value}</Box>
    </Stack>
  );

  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, px: 1.5, py: 1 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Bank reconciliation</Typography>
          <Typography variant="caption" color="text.secondary">
            As on {dayjs(brs.asOn).format("DD MMM YYYY")}, the statement&apos;s last day
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={busy ? <CircularProgress size={14} /> : <PictureAsPdfOutlined />}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(false);
            try {
              await downloadPdf(brs, account, company);
            } catch {
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          PDF
        </Button>
      </Stack>
      {row("Balance as per books", drCr(brs.bookBalance), true)}
      {parts.map((part) => (
        <Box key={part.title} sx={{ py: 0.5, borderTop: "1px solid #F5F3EF" }}>
          {row(part.title, (part.sign > 0 ? "+ " : "− ") + money(part.items.reduce((sum, item) => sum + item.amount, 0)))}
          {part.items.map((item, index) => (
            <Stack key={index} direction="row" justifyContent="space-between" spacing={1} sx={{ pl: 1.5, fontSize: 12.5, color: "text.secondary" }}>
              <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                {dayjs(item.date).format("DD-MM-YY")} · {item.text}
              </Box>
              <Box sx={{ whiteSpace: "nowrap" }}>{money(item.amount)}</Box>
            </Stack>
          ))}
        </Box>
      ))}
      <Box sx={{ borderTop: 1, borderColor: "divider", mt: 0.5 }}>
        {row("Balance as per bank (worked out)", drCr(brs.workedOut), true)}
        {brs.bankBalance !== null ? row("Balance on the statement", drCr(brs.bankBalance)) : null}
      </Box>
      {brs.unexplained === null ? (
        <Typography variant="caption" color="text.secondary">
          The statement has no balance column, so the last figure could not be checked.
        </Typography>
      ) : brs.unexplained === 0 ? (
        <Alert severity="success" sx={{ mt: 0.75, py: 0 }}>
          Reconciled: every difference is explained.
        </Alert>
      ) : (
        <Alert severity="warning" sx={{ mt: 0.75, py: 0 }}>
          {money(brs.unexplained)} is still not explained. An entry before this statement&apos;s first date may be
          missing in the bank or in the books.
        </Alert>
      )}
      {error ? (
        <Alert severity="error" sx={{ mt: 0.75, py: 0 }}>
          The PDF could not be made. Try again.
        </Alert>
      ) : null}
    </Box>
  );
}
