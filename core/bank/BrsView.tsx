"use client";

import { currency } from "@/schema-utils";
import { PictureAsPdfOutlined } from "@mui/icons-material";
import { Alert, Button, CircularProgress } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { memo, useState } from "react";
import { makePdf, savePdf } from "../report-pdf/smallPdf";
import { Brs, brsParts } from "./brs";

const money = (value: number) => currency(Math.abs(value)).trim();
const drCr = (value: number) => `${money(value)} ${value >= 0 ? "Dr" : "Cr"}`;

/** With its sign, for what adds to the balance or takes away from it. */
const signed = (value: number) => `${value < 0 ? "−" : "+"} ${money(value)}`;

const downloadPdf = async (brs: Brs, account: string, company: string) =>
  savePdf(
    await makePdf(`BRS ${account} ${dayjs(brs.asOn).format("DD-MM-YYYY")}`, async () =>
      (await import("./BrsPdf")).BrsDocument({ brs, account, company })
    )
  );

/** Bank reconciliation statement on the statement's last date. */
export const BrsView = memo(function BrsView({ brs, account, company }: { brs: Brs; account: string; company: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const parts = brsParts(brs);

  const row = (label: string, value: number, text: string, strong = false) => (
    <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ py: 0.4, fontSize: 13.5, fontWeight: strong ? 800 : 600 }}>
      <Box sx={{ minWidth: 0 }}>{label}</Box>
      <Box sx={{ whiteSpace: "nowrap", color: value < 0 ? "error.main" : "success.main" }}>{text}</Box>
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
      {row("Balance as per books", brs.bookBalance, drCr(brs.bookBalance), true)}
      {parts.map((part) => (
        <Box key={part.title} sx={{ py: 0.5, borderTop: "1px solid #F5F3EF" }}>
          {row(part.title, part.total, signed(part.total))}
          {part.items.map((item, index) => (
            <Box key={index} sx={{ display: "grid", gridTemplateColumns: "56px minmax(0,1fr) auto", columnGap: 1, py: 0.3, borderTop: "1px solid #F0EDE7", fontSize: 12.5, lineHeight: 1.4 }}>
              <Box sx={{ color: "text.secondary" }}>{dayjs(item.date).format("DD-MM-YY")}</Box>
              <Box sx={{ overflowWrap: "anywhere" }}>{item.text}</Box>
              <Box sx={{ whiteSpace: "nowrap" }}>{part.bothWays ? signed(item.amount) : money(item.amount)}</Box>
            </Box>
          ))}
        </Box>
      ))}
      <Box sx={{ borderTop: 1, borderColor: "divider", mt: 0.5 }}>
        {row("Balance as per bank, worked out", brs.workedOut, drCr(brs.workedOut), true)}
        {brs.bankBalance !== null ? row("Balance on the bank statement", brs.bankBalance, drCr(brs.bankBalance), true) : null}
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
});
