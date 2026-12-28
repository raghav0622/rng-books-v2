"use client";

import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { DEFAULT_GROUPS, DefaultGroup } from "@/core/group/defaults";
import { BrandMark } from "@/core/layout/BrandMark";
import { SHORTCUT_GROUPS, ShortcutTable } from "@/core/keyboard/ShortcutsHelp";
import {
  AccountBalanceWalletOutlined,
  AccountTreeOutlined,
  ArrowBack,
  ArrowForward,
  BusinessOutlined,
  CalendarMonthOutlined,
  MenuBookOutlined,
  ReceiptLongOutlined,
} from "@mui/icons-material";
import { Box, Button, ButtonBase, Container, Stack, Typography } from "@mui/material";
import Link from "@/core/navigation/Link";
import { ReactNode, useEffect, useState } from "react";

const SECTIONS = [
  { id: "start", label: "How the app is organised" },
  { id: "books", label: "Accounts and ledgers" },
  { id: "indian", label: "Indian accounting basics" },
  { id: "drcr", label: "Dr and Cr in RNG Books" },
  { id: "statements", label: "Statements" },
  { id: "defaults", label: "Standard groups" },
  { id: "tasks", label: "Everyday tasks" },
  { id: "shortcuts", label: "Keyboard shortcuts" },
  { id: "faq", label: "Questions" },
];

/* ---------- small building blocks ---------- */

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <Box component="section" id={id} sx={{ scrollMarginTop: 24, mb: { xs: 6, md: 8 } }}>
      <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", color: "text.secondary", mb: 0.75 }}>
        {eyebrow}
      </Typography>
      <Typography component="h2" sx={{ fontWeight: 800, fontSize: { xs: 24, md: 30 }, letterSpacing: -0.8, lineHeight: 1.15, mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function P({ children }: { children: ReactNode }) {
  return (
    <Typography sx={{ fontSize: 15.5, lineHeight: 1.75, color: "#3F3F46", mb: 1.5, maxWidth: 720 }}>
      {children}
    </Typography>
  );
}

function Card({ children, tone = "light" }: { children: ReactNode; tone?: "light" | "dark" }) {
  return (
    <Box
      sx={{
        p: { xs: 2, md: 2.5 },
        borderRadius: 4,
        border: "1px solid #E4E4E7",
        bgcolor: tone === "light" ? "#fff" : "#F4F4F5",
        color: "text.primary",
        height: "100%",
      }}
    >
      {children}
    </Box>
  );
}

function Tag({ children, color = "neutral" }: { children: ReactNode; color?: "neutral" | "green" | "red" }) {
  const palette = {
    neutral: { bg: "#F4F4F5", fg: "#18181B" },
    green: { bg: "#EEF7F0", fg: "#15803D" },
    red: { bg: "#FBEFEE", fg: "#B42318" },
  }[color];
  return (
    <Box component="span" sx={{ display: "inline-block", px: 0.9, py: 0.2, borderRadius: 1.5, fontSize: 12.5, fontWeight: 700, bgcolor: palette.bg, color: palette.fg, whiteSpace: "nowrap" }}>
      {children}
    </Box>
  );
}

/* ---------- content pieces ---------- */

function Hierarchy() {
  const steps = [
    { icon: <BusinessOutlined />, title: "Company", text: "A person, HUF or firm. Identified by PAN." },
    { icon: <CalendarMonthOutlined />, title: "Financial year", text: "1 April to 31 March. Closed years stay locked." },
    { icon: <AccountTreeOutlined />, title: "Groups", text: "Heads like Bank Accounts or Indirect Expenses." },
    { icon: <MenuBookOutlined />, title: "Books", text: "Accounts and ledgers that hold the balances." },
    { icon: <ReceiptLongOutlined />, title: "Entries", text: "Each voucher touches two books, Dr and Cr." },
  ];
  return (
    <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" }, mt: 2.5 }}>
      {steps.map((step, index) => (
        <Box key={step.title} sx={{ position: "relative" }}>
          <Card>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Box sx={{ width: 34, height: 34, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: "#F4F4F5", "& svg": { fontSize: 19 } }}>
                {step.icon}
              </Box>
              <Typography sx={{ fontSize: 12, fontWeight: 800, color: "text.secondary" }}>{index + 1}</Typography>
            </Stack>
            <Typography sx={{ fontWeight: 800, fontSize: 15.5 }}>{step.title}</Typography>
            <Typography sx={{ fontSize: 13.5, color: "text.secondary", mt: 0.5, lineHeight: 1.55 }}>{step.text}</Typography>
          </Card>
        </Box>
      ))}
    </Box>
  );
}

function GoldenRules() {
  const rules = [
    {
      type: "Personal account",
      who: "People, firms, banks, HUFs",
      dr: "Debit the receiver",
      cr: "Credit the giver",
      eg: "Paid ₹5,000 to Ramesh: Ramesh A/c Dr, Cash A/c Cr.",
    },
    {
      type: "Real account",
      who: "Things you own: cash, FD, gold, car, shares",
      dr: "Debit what comes in",
      cr: "Credit what goes out",
      eg: "Bought gold for ₹50,000 by bank: Gold A/c Dr, Bank A/c Cr.",
    },
    {
      type: "Nominal account",
      who: "Incomes, expenses, gains, losses",
      dr: "Debit all expenses and losses",
      cr: "Credit all incomes and gains",
      eg: "FD interest ₹2,000 credited: Bank A/c Dr, Interest A/c Cr.",
    },
  ];
  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" }, mt: 2.5 }}>
      {rules.map((rule) => (
        <Card key={rule.type}>
          <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{rule.type}</Typography>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary", mb: 1.75 }}>{rule.who}</Typography>
          <Stack spacing={0.75} sx={{ mb: 1.75 }}>
            <Stack direction="row" spacing={1} alignItems="center"><Tag color="red">Dr</Tag><Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>{rule.dr}</Typography></Stack>
            <Stack direction="row" spacing={1} alignItems="center"><Tag color="green">Cr</Tag><Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>{rule.cr}</Typography></Stack>
          </Stack>
          <Typography sx={{ fontSize: 13, color: "#52525B", bgcolor: "#FAFAFA", border: "1px solid #F0F0F2", borderRadius: 2, p: 1.25, lineHeight: 1.55 }}>
            {rule.eg}
          </Typography>
        </Card>
      ))}
    </Box>
  );
}

function SampleLedger() {
  const rows = [
    { date: "01-04-25", text: "By Balance b/d", dr: "₹20,000.00", cr: "", bal: "₹20,000.00 Dr" },
    { date: "05-04-25", text: "By Salary", dr: "₹75,000.00", cr: "", bal: "₹95,000.00 Dr" },
    { date: "09-04-25", text: "To Electricity", dr: "", cr: "₹3,200.00", bal: "₹91,800.00 Dr" },
    { date: "15-04-25", text: "To HDFC FD", dr: "", cr: "₹50,000.00", bal: "₹41,800.00 Dr" },
  ];
  return (
    <Box sx={{ border: "1px solid #E4E4E7", borderRadius: 4, overflow: "hidden", bgcolor: "#fff", mt: 2.5, maxWidth: 760 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5, borderBottom: "1px solid #E4E4E7" }}>
        <Box>
          <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "text.secondary" }}>Account · sample</Typography>
          <Typography sx={{ fontWeight: 800, fontSize: 17 }}>SBI Savings</Typography>
        </Box>
        <Typography sx={{ fontWeight: 800, color: "#15803D" }}>₹41,800.00 Dr</Typography>
      </Stack>
      <Box sx={{ overflowX: "auto" }}>
        <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5, "& th": { textAlign: "left", fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary", fontWeight: 700, px: { xs: 1, sm: 2 }, py: 1, bgcolor: "#FAFAFA" }, "& td": { px: { xs: 1, sm: 2 }, py: 1, borderTop: "1px solid #F0F0F2", whiteSpace: "nowrap" }, "& .num": { textAlign: "right" } }}>
          <thead>
            <tr><th>Date</th><th>Particulars</th><th className="num">Debit (Dr)</th><th className="num">Credit (Cr)</th><th className="num">Balance</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.date + row.text}>
                <td style={{ color: "#71717A" }}>{row.date}</td>
                <td style={{ fontWeight: 600 }}>{row.text}</td>
                <td className="num" style={{ color: "#15803D", fontWeight: 600 }}>{row.dr}</td>
                <td className="num" style={{ color: "#B42318", fontWeight: 600 }}>{row.cr}</td>
                <td className="num" style={{ fontWeight: 700 }}>{row.bal}</td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
}

function DefaultGroupsGrid() {
  const sides: { side: DefaultGroup["side"]; title: string; note: string; where: string }[] = [
    { side: "Asset", title: "Assets", note: "Normal balance Dr", where: "Balance Sheet · right" },
    { side: "Liability", title: "Liabilities", note: "Normal balance Cr", where: "Balance Sheet · left" },
    { side: "Income", title: "Incomes", note: "Normal balance Cr", where: "Capital A/c · Cr side" },
    { side: "Expense", title: "Expenses", note: "Normal balance Dr", where: "Capital A/c · Dr side" },
    { side: "Capital", title: "Capital", note: "Drawings reduce capital (Dr)", where: "Capital A/c · Dr side" },
  ];
  return (
    <Stack spacing={1.5} sx={{ mt: 2.5 }}>
      {sides.map((side) => {
        const groups = DEFAULT_GROUPS.filter((group) => group.side === side.side);
        return (
          <Card key={side.side}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "baseline" }} spacing={0.5} sx={{ mb: 1.5 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{side.title}</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                <Tag>{side.where}</Tag>
                <Tag color={side.note.includes("Dr") ? "red" : "green"}>{side.note}</Tag>
              </Stack>
            </Stack>
            <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}>
              {groups.map((group) => (
                <Box key={group.slug} sx={{ p: 1.5, borderRadius: 3, bgcolor: "#FAFAFA", border: "1px solid #F0F0F2" }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>{group.name}</Typography>
                  <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.5, my: 0.5 }}>{group.description}</Typography>
                  <Typography sx={{ fontSize: 12, color: "#52525B" }}>
                    e.g. {group.examples.join(", ")}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Card>
        );
      })}
    </Stack>
  );
}

function Shortcuts() {
  return (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, mt: 2.5, maxWidth: 980 }}>
      {SHORTCUT_GROUPS.map((group) => (
        <Box key={group.title} sx={{ px: 2, py: 1.5, borderRadius: 3, bgcolor: "#fff", border: "1px solid #E4E4E7", minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 15, mb: 0.5 }}>{group.title}</Typography>
          <ShortcutTable rows={group.rows} />
        </Box>
      ))}
    </Box>
  );
}

function Task({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Stack direction="row" spacing={1.75} sx={{ py: 1.75, borderTop: "1px solid #E4E4E7" }}>
      <Box sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: "50%", bgcolor: "#E4E4E7", color: "#3F3F46", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 13 }}>
        {n}
      </Box>
      <Box>
        <Typography sx={{ fontWeight: 800, fontSize: 16 }}>{title}</Typography>
        <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7, mt: 0.25 }}>{children}</Typography>
      </Box>
    </Stack>
  );
}

function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <Box component="details" sx={{ borderTop: "1px solid #E4E4E7", py: 1.5, "& summary": { cursor: "pointer", fontWeight: 700, fontSize: 15.5, listStyle: "none" }, "& summary::after": { content: '"+"', float: "right", color: "#71717A" }, "&[open] summary::after": { content: '"–"' } }}>
      <summary>{q}</summary>
      <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7, mt: 1 }}>{children}</Typography>
    </Box>
  );
}

/* ---------- page ---------- */

export default function DocsPage() {
  const hasKeyboard = useHasKeyboard();
  const sections = SECTIONS.filter((section) => hasKeyboard || section.id !== "shortcuts");
  const [active, setActive] = useState(SECTIONS[0].id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    SECTIONS.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "#F6F6F7" }}>
      {/* Hero */}
      <Box sx={{ background: "linear-gradient(180deg, #F4F4F5 0%, #ECECEE 100%)", color: "#27272A", borderBottom: "1px solid #E4E4E7", position: "relative", overflow: "hidden" }}>
        <Box sx={{ position: "absolute", width: 600, height: 600, right: -200, top: -260, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.8), transparent 65%)" }} />
        <Container maxWidth="lg" sx={{ position: "relative", py: { xs: 4, md: 7 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: { xs: 4, md: 7 } }}>
            <Stack direction="row" spacing={1.25} alignItems="center" component={Link} href="/" sx={{ color: "#27272A", textDecoration: "none" }}>
              <BrandMark size={36} />
              <Typography noWrap sx={{ fontWeight: 800, fontSize: 17 }}>RNG Books</Typography>
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, ml: 1, px: 1, py: 0.25, borderRadius: 1.5, fontSize: 12, fontWeight: 700, bgcolor: "#fff", border: "1px solid #E4E4E7" }}>Docs</Box>
            </Stack>
            <Button component={Link} href="/" startIcon={<ArrowBack />} sx={{ color: "#52525B", whiteSpace: "nowrap", flexShrink: 0 }}>
              Open the app
            </Button>
          </Stack>
          <Typography component="h1" sx={{ fontWeight: 800, fontSize: { xs: 34, md: 56 }, letterSpacing: { xs: -1.2, md: -2 }, lineHeight: 1.02, maxWidth: 760 }}>
            Your books, the{" "}
            <Box component="span" sx={{ background: "linear-gradient(90deg, #52525B, #A1A1AA)", WebkitBackgroundClip: "text", color: "transparent" }}>
              Indian way.
            </Box>
          </Typography>
          <Typography sx={{ mt: 2, fontSize: { xs: 16, md: 19 }, color: "#52525B", maxWidth: 620, lineHeight: 1.6 }}>
            How RNG Books is laid out, what Dr and Cr mean on every screen, the standard groups it sets up, and the golden rules behind them.
          </Typography>
          {/* Wide screens have the list of sections beside the text. */}
          <Stack component="nav" aria-label="On this page" direction="row" sx={{ display: { md: "none" }, mt: 3, flexWrap: "wrap", gap: 1 }}>
            {sections.map((section) => (
              <ButtonBase
                key={section.id}
                component="a"
                href={"#" + section.id}
                sx={{ px: 1.5, height: 38, borderRadius: 99, fontSize: 13.5, fontWeight: 600, border: "1px solid #D4D4D8", bgcolor: "#fff", color: "#3F3F46" }}
              >
                {section.label}
              </ButtonBase>
            ))}
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "220px minmax(0, 1fr)" }, gap: { md: 6 } }}>
          {/* Table of contents */}
          <Box component="nav" sx={{ display: { xs: "none", md: "block" } }}>
            <Box sx={{ position: "sticky", top: 24 }}>
              <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.3, textTransform: "uppercase", color: "text.secondary", mb: 1.25, px: 1.25 }}>
                On this page
              </Typography>
              <Stack spacing={0.25}>
                {sections.map((section) => (
                  <ButtonBase
                    key={section.id}
                    component="a"
                    href={"#" + section.id}
                    sx={{
                      justifyContent: "flex-start",
                      textAlign: "left",
                      px: 1.25,
                      py: 0.8,
                      borderRadius: 2,
                      fontSize: 14,
                      fontWeight: active === section.id ? 700 : 500,
                      color: active === section.id ? "text.primary" : "text.secondary",
                      bgcolor: active === section.id ? "#fff" : "transparent",
                      boxShadow: active === section.id ? "0 1px 2px rgba(0,0,0,.06)" : "none",
                      "&:hover": { color: "text.primary" },
                    }}
                  >
                    {section.label}
                  </ButtonBase>
                ))}
              </Stack>
            </Box>
          </Box>

          <Box>
            <Section id="start" eyebrow="Start here" title="How the app is organised">
              <P>
                Everything lives inside a <b>company</b> (a person, an HUF or a firm). Each company has one or more <b>financial years</b>.
                Inside a year you keep <b>groups</b>, the <b>books</b> under them, and the <b>entries</b> that move money between two books.
              </P>
              <Hierarchy />
            </Section>

            <Section id="books" eyebrow="Two kinds of books" title="Accounts and ledgers">
              <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
                <Card>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <AccountBalanceWalletOutlined />
                    <Typography sx={{ fontWeight: 800, fontSize: 18 }}>Accounts</Typography>
                  </Stack>
                  <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7 }}>
                    What you own or owe: cash, bank, FD, PPF, shares, property, loans, debtors and creditors.
                    They sit under <b>Balance Sheet</b> groups and carry forward into the next year.
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}><Tag color="green">Money in → Dr</Tag><Tag color="red">Money out → Cr</Tag></Stack>
                </Card>
                <Card>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <MenuBookOutlined />
                    <Typography sx={{ fontWeight: 800, fontSize: 18 }}>Ledgers</Typography>
                  </Stack>
                  <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7 }}>
                    Where money came from or went: salary, interest, rent, expenses and drawings.
                    They sit under <b>Capital A/c</b> groups; their total closes into capital at year end.
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}><Tag color="green">Income → Cr</Tag><Tag color="red">Expense → Dr</Tag></Stack>
                </Card>
              </Box>
            </Section>

            <Section id="indian" eyebrow="The basics" title="Indian accounting in one page">
              <P>
                Indian double-entry splits every account into three types. Each type has its own <b>golden rule</b> for which side is
                debited and which is credited. Every entry has one Dr and one Cr of the same amount, so the books always balance.
              </P>
              <GoldenRules />
              <Box sx={{ mt: 2.5 }}>
                <Card tone="dark">
                  <Typography sx={{ fontWeight: 800, fontSize: 17, mb: 0.75 }}>Modern rule, same result</Typography>
                  <Typography sx={{ fontSize: 14.5, color: "#52525B", lineHeight: 1.7 }}>
                    Assets and expenses increase with a <b>Dr</b>. Liabilities, capital and income increase with a{" "}
                    <b>Cr</b>. Use whichever rule you find easier; RNG Books shows the same Dr and Cr either way.
                  </Typography>
                </Card>
              </Box>
            </Section>

            <Section id="drcr" eyebrow="On screen" title="How Dr and Cr show in RNG Books">
              <P>
                Every balance carries its side: <Tag color="green">₹41,800.00 Dr</Tag> on a bank account means money in the bank;
                <Tag color="green">₹17,500.00 Cr</Tag> on an income ledger means income earned. Green shows a book that has gained, red one that has gone down.
              </P>
              <P>
                In entries the Dr side says <b>By</b> the other book, the Cr side says <b>To</b> it. Book statements list
                <b> Debit (Dr)</b> before <b>Credit (Cr)</b>, with a running balance.
              </P>
              <SampleLedger />
            </Section>

            <Section id="statements" eyebrow="Reports" title="Statements">
              <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
                <Card>
                  <Typography sx={{ fontWeight: 800, fontSize: 18, mb: 1 }}>Balance Sheet</Typography>
                  <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7 }}>
                    Horizontal Indian format: <b>Liabilities</b> (with Capital A/c) on the left, <b>Assets</b> on the right.
                    The difference shows as <i>Surplus</i> or <i>Short</i> so both sides total the same.
                  </Typography>
                </Card>
                <Card>
                  <Typography sx={{ fontWeight: 800, fontSize: 18, mb: 1 }}>Capital A/c</Typography>
                  <Typography sx={{ fontSize: 14.5, color: "#3F3F46", lineHeight: 1.7 }}>
                    Opening capital and incomes on the <b>Cr</b> side; drawings, expenses and losses on the <b>Dr</b> side.
                    The closing figure moves to the Balance Sheet.
                  </Typography>
                </Card>
              </Box>
              <P>
                Tap any book or group in a statement for a quick look at its last 10 entries, then open the full statement only if you need it.
              </P>
            </Section>

            <Section id="defaults" eyebrow="Ready to use" title="Standard groups">
              <P>
                New financial years start with these common Indian heads, so you can add books straight away. For an older year, open
                <b> Groups</b> and use <b>Add standard groups</b>. Rename, move or delete any of them; only Balance Sheet and Capital A/c are fixed.
              </P>
              <DefaultGroupsGrid />
            </Section>

            <Section id="tasks" eyebrow="How to" title="Everyday tasks">
              <Box sx={{ maxWidth: 760 }}>
                <Task n={1} title="Start a company and year">From Companies press New company, then Add year. Later years come from the + button with the next year on it, which asks you to lock the old year first and then carries every closing balance forward.</Task>
                <Task n={2} title="Add books">Use New → Account for cash, bank and assets, New → Ledger for incomes, expenses and parties. Pick a standard group for each, then the opening balance: CR adds to the book, DR takes away. For a whole list at once use New → Many ledgers, or the list button on a group&apos;s preview: pick the group and paste the names, one per line. To move a book to another group later, press its pencil (Edit) and pick the group. Accounts and Ledgers list every group with its books and balances in columns. Use the sort buttons for name, balance, entries or last entry, type in the filter to find a book, and click a group to open or close it. Account to account lists money moved between your own accounts, each as a double entry (the account that got the money Dr, To the one it left), with the net balance of each account; the net of all of them is always zero. Clicking a book shows a quick preview with a button for the whole book<KeyboardOnly>; Shift + click opens the book itself</KeyboardOnly>. A book page shows a summary by book on top, each book once with its net amount: Dr on the left, Cr on the right.</Task>
                <Task n={3} title="Post an entry">Press New entry: it is on every page, and beside each open year on Companies, so an entry is one press away. On a phone type the amount, choose DR or CR, then tap the linked book; the books you use most with that account come first, and a book that is not there yet can be made on the spot<KeyboardOnly>. N opens the form on any page. Enter moves to the next box and Ctrl + Enter saves</KeyboardOnly>. Dates can be typed short: 5 is the 5th of this month, 5/4 is 5 April, T is today. The amount can be a sum like 1250*12. <KeyboardOnly>+ or C makes it CR, − or D makes it DR; in the amount box, Shift + ↑ makes it CR and Shift + ↓ makes it DR. </KeyboardOnly>With Next entry ticked the form stays open for the next one. In search you can type “rent 45000” to post straight away. In a book and on Entries, click a column heading to sort by it.</Task>
                <Task n={4} title="Fix an entry">Click an entry (tap it on a phone). You can change both books, the date, the amount, the type and the narration. It keeps its serial number; it moves only when the new date belongs somewhere else. In a book on a phone, tap the Dr / Cr box of an entry to select it.</Task>
                <Task n={5} title="Import from Excel">Download the template from Entries (or from a book), pick Book and Link Book from the dropdown, write the amount in CR or DR, then Import Excel. If the file has a name that is not a book yet, the import lists it: say Account or Ledger and press Create. It goes in Imported Accounts or Imported Ledgers; move it to its real group later with Edit.</Task>
                <Task n={6} title="Get a PDF or Excel">Press Report, pick the period (the whole year, a quarter or a month), choose the full year, this book or your own mix, then PDF or Excel. In your own mix, Combined summary, Separate summary and Every entry are separate choices, and so are the index page and the account to account list. With Entries under each head on, the combined summary shows how each total is made: the Dr side and then the Cr side, every head in a box of its own with its total and the entries that make it. Each entry has its date, both books (From IOB to Food, By Fees in IOB) and narration, and a minus if it went the other way. The PDF shows statements with books under their groups, then the accounts, the account to account list and the ledgers. Entries are in two columns, and every page shows the dates. For a quarter or month, books show only that period&apos;s entries with the balance brought forward, and the Balance Sheet is as on its last day. The Excel file has the Balance Sheet, Trial Balance and every entry, ready for your CA.</Task>
                <Task n={7} title="Send a party its statement">Open the party&apos;s ledger, press Report, make the PDF, then Share on WhatsApp. On a phone the file itself is shared; on a computer WhatsApp opens and you attach the file from downloads.</Task>
                <Task n={8} title="Copy, delete and undo">The ⋮ menu of an entry has Copy entry, Repeat every month, Add attachment and Delete. After a delete you have 8 seconds to press Undo. To delete many at once, tick them in a book and press Delete in the bar below. The red sweep button in a book&apos;s toolbar deletes every entry of that book except its opening balance. Undo works for these too. If you save an entry that is already in the books, the app asks once more.</Task>
                <Task n={9} title="Post rent, salary or EMI every month">On Entries press Monthly entries and add each one once. Every month pick the month and press Add. A month that is already posted cannot be posted twice.</Task>
                <Task n={10} title="Match with the bank">Open the bank account and press Match bank. Choose the Excel or CSV statement from your bank. You see what matches, what is missing in your books, and where the amount differs. Pick the other book for the missing lines and add them together. The file stays on your device. Below the match, the Bank reconciliation (BRS) on the statement&apos;s last day explains the gap: cheques not yet presented, deposits not yet credited, bank charges and interest not in books. Press PDF to keep it. Put the cheque or UPI number in the Cheque / UPI ref box of an entry and the match pairs it even when dates differ.</Task>
                <Task n={11} title="See months and compare years">Monthly shows money in and out for each month, for all accounts or one. Compare with last year lists the ledgers that changed the most. Where the money went shows the five biggest expenses, and Cash flow splits cash and bank into day-to-day, assets, and loans and drawings.</Task>
                <Task n={12} title="Keep the bill or receipt with an entry">Press Take photo or Add attachment while making the entry, or choose Add attachment in the ⋮ menu of an entry made before. Photos and PDFs, up to 5 per entry. Sending them needs the internet. On an Android phone with the app installed there is a shorter way: press Share on a payment screenshot in PhonePe, GPay or your gallery and pick RNG Books. New entry opens with it attached, so only the amount and the books are left.</Task>
                <Task n={13} title="Take a backup">On Companies press Backup on a company to save all its years in one file. Restore adds that file as a new company and never overwrites anything. Attachments are not part of the file. Besides this, a copy of every company is saved in the cloud once a week when you open the app; the clock button on a company lists the last four with their time, to open or restore, and uploads a downloaded file too. To bring back only some entries, open the year, then Check books, then Get entries back.</Task>
                <Task n={14} title="Install on your phone">Open your account menu (the round letter, top right) and choose Install app. RNG Books then opens full screen from your home screen, also without internet, and new versions come by themselves. Press and hold its icon for New entry and Entries.</Task>
                <Task n={15} title="Check the books before closing the year">Check books tries its rules on every book, every group with the groups under it, and every month, often over a thousand checks, and lists likely mistakes: an entry that does not agree in its two books, a Balance Sheet that does not agree, dates outside the year, suspense not cleared, cash below zero, balances on the wrong side, cash over the tax limits (from April 2026 s.36(4), 185, 186 and 188; before that s.40A(3), 269SS, 269ST and 269T), rent and fees to look at for TDS, entries posted twice or with the same cheque or UPI ref, an amount far above the usual or with its digits mixed up, a cheque number missing in between, a month missed in rent, EMI, SIP or your monthly entries, a narration that names another ledger, an entry with CR and DR swapped, days or banks with nothing entered, bank or loan interest not entered, depreciation not posted, an asset, a deposit or a whole EMI put as an expense, assets with no bill, a wrong PAN or IFSC, big entries with no narration and more. Click an entry in the list to fix it there. If a line is right as it is, press ✓ to mark it fine, or write a comment on it; marked lines move to a list below and come back if the entry changes. The year-end checklist beside it shows what is still open.</Task>
                <Task n={16} title="See past changes of an entry">The ⋮ menu of an entry has History: each earlier version, with what changed highlighted. The last 10 changes are kept.</Task>
                <Task n={17} title="Work without internet">Once opened online, the app opens offline too. Changes show at once, online or not. If one cannot be saved it is taken back and a note says why. Entries made offline are sent when the connection is back; a note at the bottom tells you when all is saved. Do not clear the browser data while changes are waiting.</Task>
                <Task n={18} title="Get notifications">Open your account menu (your name at the foot of the sidebar, or the round letter at the top right) and choose Notifications. Pick what to be told about: monthly entries that are due, a daily reminder at your time when no entry was made that day, and reports or offline changes that finish while the app is in the background. The settings are for this device only.</Task>
                <Task n={19} title="Lock the app with your fingerprint">Choose App lock in your account menu and switch it on. RNG Books then asks for the fingerprint, face or PIN of this device before it shows the books, once it was closed or in the background for a minute; set another time there if you like. Lock now in the same menu locks it at once. If the device does not know you, your RNG Books password opens the app. The lock is for this device only.</Task>
              </Box>
            </Section>

            <KeyboardOnly><Section id="shortcuts" eyebrow="Faster" title="Keyboard shortcuts">
              <Typography sx={{ fontSize: 14.5, color: "#3F3F46", maxWidth: 760 }}>Press ? anywhere in a company to see this list. Single keys like N or / do nothing while you type in a box.</Typography>
              <Shortcuts />
            </Section></KeyboardOnly>

            <Section id="faq" eyebrow="Help" title="Questions">
              <Box sx={{ maxWidth: 760 }}>
                <Faq q="Why does my bank show Dr when it has money?">In Indian books a bank or cash account is a real (asset) account. Money held there is a debit balance, so a healthy bank account reads Dr.</Faq>
                <Faq q="What is the difference between an account and a ledger here?">Accounts are Balance Sheet items you own or owe. Ledgers are the Capital A/c side: incomes, expenses and drawings that close into capital.</Faq>
                <Faq q="What does “Show as one total line in statements” on a group do?">When it is on, the Balance Sheet or Capital A/c shows that group as a single line with its total, and the group gets its own small statement below with every book in it. When it is off, each book of the group appears on its own line in the main statement. Use it for groups with many small books, like Sundry Debtors or Indirect Expenses.</Faq>
                <Faq q="I forgot my password. What now?">On the sign-in page press Forgot password and enter your email. You get a link to set a new one. Look in spam if it does not arrive.</Faq>
                <Faq q="Can I change a closed year?">You can lock and unlock the latest year from ⋮ on its company. Once the next year has started, the old one can never be unlocked, so its figures stay as filed. Its closing balances become the new year&apos;s opening balances.</Faq>
                <Faq q="Do the standard groups change my existing data?">No. They are only added to new years, or when you press Add standard groups. Names already in use are skipped.</Faq>
              </Box>
            </Section>

            <Card tone="dark">
              <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={2}>
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 20 }}>Ready to keep books?</Typography>
                  <Typography sx={{ color: "#52525B", fontSize: 14.5 }}>{hasKeyboard ? `Press ${formatShortcut("ctrl+k")}` : "Press Search"} anywhere in the app to find a book in a second.</Typography>
                </Box>
                <Button component={Link} href="/" endIcon={<ArrowForward />} variant="contained" sx={{ px: 2.5 }}>
                  Open RNG Books
                </Button>
              </Stack>
            </Card>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
