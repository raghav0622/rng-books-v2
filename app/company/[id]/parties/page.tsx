"use client";

import { ListSkeleton } from "@/components/Skeletons";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { useAccountAPI, useCompanyWatch, useFYWatch } from "@/core";
import { bookKind } from "@/core/insights/classify";
import { Ageing, BUCKET_LABELS, ageBalance, reminderText, whatsappLink, whatsappNumber } from "@/core/insights/parties";
import { useYearContext } from "@/core/year";
import { currency, fireDate } from "@/schema-utils";
import { Edit, WhatsApp } from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link as MuiLink,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "@/core/navigation/Link";
import { useEffect, useMemo, useState } from "react";

type Party = { id: string; name: string; phone?: string | null; locked: boolean; ageing: Ageing };

const amount = (value: number) => (value ? currency(Math.abs(value)).trim() : "–");
const ageColor = (days: number) => (days > 90 ? "error.main" : days > 60 ? "#B45309" : "text.secondary");

function PhoneDialog({ party, onClose }: { party: Party; onClose: () => void }) {
  const { updateAccountState } = useAccountAPI();
  const [phone, setPhone] = useState(party.phone ?? "");
  const valid = !phone.trim() || !!whatsappNumber(phone);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Mobile of {party.name}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label="Mobile number"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputProps={{ inputMode: "tel", maxLength: 16 }}
          error={!valid}
          helperText={valid ? "10 digits. Reminders open WhatsApp with this number." : "Not a 10-digit Indian mobile"}
          sx={{ mt: 1 }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && valid) {
              updateAccountState(party.id, () => ({ phone: phone.trim() || undefined }));
              onClose();
            }
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!valid}
          onClick={() => {
            updateAccountState(party.id, () => ({ phone: phone.trim() || undefined }));
            onClose();
          }}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function PartyList({
  title,
  hint,
  parties,
  base,
  remind,
  onPhone,
}: {
  title: string;
  hint: string;
  parties: Party[];
  base: string;
  remind?: (party: Party) => string;
  onPhone: (party: Party) => void;
}) {
  const total = parties.reduce(
    (sum, party) => {
      party.ageing.buckets.forEach((value, index) => (sum.buckets[index] += value));
      sum.all += Math.abs(party.ageing.balance);
      return sum;
    },
    { all: 0, buckets: [0, 0, 0, 0] }
  );

  const actions = (party: Party) => (
    <Stack direction="row" spacing={0.25} justifyContent="flex-end">
      {remind ? (
        <Tooltip title={party.phone ? `Remind on WhatsApp (${party.phone})` : "Remind on WhatsApp (pick the contact there)"}>
          <IconButton
            size="small"
            aria-label={`Remind ${party.name} on WhatsApp`}
            component="a"
            href={remind(party)}
            target="_blank"
            rel="noopener"
            sx={{ color: "#15803D" }}
          >
            <WhatsApp fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
      {party.locked ? null : (
        <Tooltip title={party.phone ? "Change mobile" : "Add mobile"}>
          <IconButton size="small" aria-label={`Mobile of ${party.name}`} onClick={() => onPhone(party)}>
            <Edit fontSize="inherit" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );

  return (
    <Stack spacing={1}>
      <Box>
        <Typography sx={{ fontWeight: 800, fontSize: { xs: 16, md: 18 }, letterSpacing: -0.3 }}>
          {title} · {currency(total.all).trim()}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {hint}
        </Typography>
      </Box>

      {/* Phones: one dense row per party. */}
      <Box sx={{ display: { xs: "block", md: "none" }, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, overflow: "hidden" }}>
        {parties.map((party) => (
          <Stack
            key={party.id}
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ px: 1.25, py: 0.9, "& + &": { borderTop: 1, borderColor: "divider" } }}
          >
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <MuiLink component={Link} href={`${base}/account/${party.id}`} underline="hover" color="inherit" noWrap sx={{ display: "block", fontWeight: 600, fontSize: 13.5 }}>
                {party.name}
              </MuiLink>
              <Typography noWrap sx={{ fontSize: 11.5, color: ageColor(party.ageing.oldestDays) }}>
                Oldest {party.ageing.oldestDays} days
                {party.ageing.buckets[3] ? ` · ${amount(party.ageing.buckets[3])} over 90` : ""}
              </Typography>
            </Box>
            <Typography sx={{ fontWeight: 800, fontSize: 13.5, whiteSpace: "nowrap" }}>{amount(party.ageing.balance)}</Typography>
            {actions(party)}
          </Stack>
        ))}
      </Box>

      <Box sx={{ display: { xs: "none", md: "block" }, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, overflowX: "auto" }}>
        <Table size="small" sx={{ "& .MuiTableCell-root": { py: 0.7, fontSize: 13.25, whiteSpace: "nowrap" }, "& .MuiTableCell-head": { fontSize: 11, fontWeight: 700 } }}>
          <TableHead>
            <TableRow>
              <TableCell>Party</TableCell>
              <TableCell align="right">Total</TableCell>
              {BUCKET_LABELS.map((label) => (
                <TableCell key={label} align="right">
                  {label}
                </TableCell>
              ))}
              <TableCell align="right">Oldest</TableCell>
              <TableCell align="right" width={90} />
            </TableRow>
          </TableHead>
          <TableBody>
            {parties.map((party) => (
              <TableRow key={party.id} hover>
                <TableCell sx={{ fontWeight: 600, whiteSpace: "normal !important", minWidth: 160 }}>
                  <MuiLink component={Link} href={`${base}/account/${party.id}`} underline="hover" color="inherit">
                    {party.name}
                  </MuiLink>
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 800 }}>
                  {amount(party.ageing.balance)}
                </TableCell>
                {party.ageing.buckets.map((value, index) => (
                  <TableCell key={index} align="right" sx={{ color: index === 3 && value ? "error.main" : "text.primary" }}>
                    {amount(value)}
                  </TableCell>
                ))}
                <TableCell align="right" sx={{ color: ageColor(party.ageing.oldestDays) }}>
                  {party.ageing.oldestDays} days
                </TableCell>
                <TableCell align="right">{actions(party)}</TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell sx={{ fontWeight: 800 }}>Total</TableCell>
              <TableCell align="right" sx={{ fontWeight: 800 }}>
                {amount(total.all)}
              </TableCell>
              {total.buckets.map((value, index) => (
                <TableCell key={index} align="right" sx={{ fontWeight: 800 }}>
                  {amount(value)}
                </TableCell>
              ))}
              <TableCell colSpan={2} />
            </TableRow>
          </TableBody>
        </Table>
      </Box>
    </Stack>
  );
}

export default function PartiesPage() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const { ensureAllEntries } = useYearContext();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [phoneFor, setPhoneFor] = useState<Party | null>(null);

  useEffect(() => {
    let live = true;
    setState("loading");
    ensureAllEntries().then(
      () => live && setState("ready"),
      () => live && setState("error")
    );
    return () => {
      live = false;
    };
  }, [ensureAllEntries, attempt]);

  // Ages are counted on today, or on the last day of a closed year.
  const asOf = useMemo(() => {
    const end = fireDate(fy.fyEnd);
    return new Date() < end ? new Date() : end;
  }, [fy.fyEnd]);

  const { receive, pay } = useMemo(() => {
    const parties: Party[] = fy.accounts
      .filter((book) => {
        const kind = bookKind(book, fy.groups);
        return kind === "debtors" || kind === "creditors";
      })
      .map((book) => ({
        id: book.id,
        name: book.name,
        phone: book.phone,
        locked: !!book.locked || !!fy.locked,
        ageing: ageBalance(book.transactions as never, asOf),
      }))
      .filter((party) => party.ageing.balance !== 0);
    const byOldest = (a: Party, b: Party) =>
      b.ageing.oldestDays - a.ageing.oldestDays || Math.abs(b.ageing.balance) - Math.abs(a.ageing.balance);
    return {
      // An account's Dr balance is money the party owes you.
      receive: parties.filter((party) => party.ageing.balance > 0).sort(byOldest),
      pay: parties.filter((party) => party.ageing.balance < 0).sort(byOldest),
    };
  }, [fy.accounts, fy.groups, fy.locked, asOf]);

  const base = `/company/${fy.id}`;
  const remind = (party: Party) =>
    whatsappLink(
      party.phone,
      reminderText({
        party: party.name,
        company: company.name,
        amount: currency(party.ageing.balance).trim(),
        since: party.ageing.oldest,
      })
    );

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader eyebrow={"FY " + fy.name} title="Parties" subtitle="Who owes you, whom you owe, and for how long" />
      {state === "error" ? (
        <EmptyState
          title="The entries could not be loaded"
          action={<Button variant="contained" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
        >
          Check the connection and try again.
        </EmptyState>
      ) : state === "loading" ? (
        <ListSkeleton rows={10} />
      ) : !receive.length && !pay.length ? (
        <EmptyState title="Nothing due">
          Parties are the accounts in Sundry Debtors (customers, tenants) and Sundry Creditors (suppliers). Their unpaid
          balances, and how old they are, show up here.
        </EmptyState>
      ) : (
        <Stack spacing={{ xs: 2.5, md: 3.5 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={`Ages on ${asOf.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`} />
            <Chip size="small" label="Payments settle the oldest bills first" />
          </Stack>
          {receive.length ? (
            <PartyList
              title="To receive"
              hint="Dr balances. The WhatsApp button opens a polite reminder with the amount."
              parties={receive}
              base={base}
              remind={remind}
              onPhone={setPhoneFor}
            />
          ) : null}
          {pay.length ? (
            <PartyList title="To pay" hint="Cr balances: what you owe." parties={pay} base={base} onPhone={setPhoneFor} />
          ) : null}
        </Stack>
      )}
      {phoneFor ? <PhoneDialog party={phoneFor} onClose={() => setPhoneFor(null)} /> : null}
    </Container>
  );
}
