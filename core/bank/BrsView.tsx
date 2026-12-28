"use client";

import { currency } from "@/schema-utils";
import { PictureAsPdfOutlined } from "@mui/icons-material";
import { Alert, Button, CircularProgress } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { memo, useState } from "react";
import { makePdf, savePdf } from "../report-pdf/smallPdf";
import { figure, tray, trayLine } from "../theme/theme";
import { tokens } from "../theme/tokens";
import { Brs, brsParts } from "./brs";

const money = (value: number) => currency(Math.abs(value)).trim();
const drCr = (value: number) => `${money(value)} ${value >= 0 ? "Dr" : "Cr"}`;

/** With its sign, for what adds to the balance or takes away from it. */
const signed = (value: number) => `${value < 0 ? "−" : "+"} ${money(value)}`;

const downloadPdf = async (brs: Brs, account: string, company: string) =>
  savePdf(
    await makePdf(`BRS ${account} ${dayjs(brs.asOn).format("DD-MM-YYYY")}`, async () =>
      (await import("./brsPaper")).brsPaper({ brs, account, company })
    )
  );

const card = { ...trayLine, px: 1.25, py: 0.5 } as const;

/** Bank reconciliation statement on the statement's last date. */
export const BrsView = memo(function BrsView({ brs, account, company }: { brs: Brs; account: string; company: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const parts = brsParts(brs);

  const row = (label: string, value: number, text: string, strong = false) => (
    <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1} sx={{ py: "3px", fontSize: 13.5, fontWeight: strong ? 700 : 600 }}>
      <Box sx={{ minWidth: 0 }}>{label}</Box>
      <Box sx={{ ...figure, whiteSpace: "nowrap", fontSize: strong ? 15 : 13.5, fontWeight: strong ? 750 : 650, color: value < 0 ? "error.main" : "success.main" }}>{text}</Box>
    </Stack>
  );

  return (
    <Box sx={tray}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ pl: 1, pr: "3px", pt: "3px", pb: "4px", "& .MuiButton-root": { bgcolor: "#fff" } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Bank reconciliation</Typography>
          <Typography sx={{ fontSize: 12.5, lineHeight: 1.4, color: "text.secondary" }}>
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
      <Box sx={card}>{row("Balance as per books", brs.bookBalance, drCr(brs.bookBalance), true)}</Box>
      {parts.map((part) => (
        <Box key={part.title} sx={card}>
          {row(part.title, part.total, signed(part.total))}
          {part.items.map((item, index) => (
            <Box key={index} sx={{ display: "grid", gridTemplateColumns: "56px minmax(0,1fr) auto", columnGap: 1, py: "3px", borderTop: `1px solid ${tokens.line}`, fontSize: 12.5, lineHeight: 1.4 }}>
              <Box sx={{ color: "text.secondary" }}>{dayjs(item.date).format("DD-MM-YY")}</Box>
              <Box sx={{ overflowWrap: "anywhere" }}>{item.text}</Box>
              <Box sx={{ whiteSpace: "nowrap" }}>{part.bothWays ? signed(item.amount) : money(item.amount)}</Box>
            </Box>
          ))}
        </Box>
      ))}
      <Box sx={card}>
        {row("Balance as per bank, worked out", brs.workedOut, drCr(brs.workedOut), true)}
        {brs.bankBalance !== null ? row("Balance on the bank statement", brs.bankBalance, drCr(brs.bankBalance), true) : null}
      </Box>
      {brs.unexplained === null ? (
        <Typography sx={{ px: 1, py: "3px", fontSize: 12.5, color: "text.secondary" }}>
          The statement has no balance column, so the last figure could not be checked.
        </Typography>
      ) : brs.unexplained === 0 ? (
        <Alert severity="success" sx={{ py: 0, borderRadius: "11px" }}>
          Reconciled: every difference is explained.
        </Alert>
      ) : (
        <Alert severity="warning" sx={{ py: 0, borderRadius: "11px" }}>
          {money(brs.unexplained)} is still not explained. An entry before this statement&apos;s first date may be
          missing in the bank or in the books.
        </Alert>
      )}
      {error ? (
        <Alert severity="error" sx={{ py: 0, borderRadius: "11px" }}>
          The PDF could not be made. Try again.
        </Alert>
      ) : null}
    </Box>
  );
});
