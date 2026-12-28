"use client";

import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { DEFAULT_GROUPS, DefaultGroup } from "@/core/group/defaults";
import { BrandMark } from "@/core/layout/BrandMark";
import { SHORTCUT_GROUPS, ShortcutTable } from "@/core/keyboard/ShortcutsHelp";
import { Monogram } from "@/components/Monogram";
import { tokens } from "@/core/theme/theme";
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
import { Button, Container } from "@mui/material";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";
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

const BODY = { fontSize: 14.5, lineHeight: 1.65, color: "#43382C" } as const;
const CARD = { border: `1px solid ${tokens.line}`, borderRadius: "12px", bgcolor: "#fff" } as const;
/** Parts of one card beside each other with a line between; one under the other on phones. */
const parts = (count: number) =>
  ({
    ...CARD,
    display: "grid",
    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: `repeat(${count}, minmax(0, 1fr))` },
    "& > *": { p: { xs: 1.75, md: 2.25 } },
    "& > * + *": { borderTop: { xs: `1px solid ${tokens.line}`, md: 0 }, borderLeft: { md: `1px solid ${tokens.line}` } },
  }) as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Box component="section" id={id} sx={{ scrollMarginTop: 20, mb: { xs: 4, md: 5.5 } }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: { xs: 20, md: 24 }, letterSpacing: "-0.02em", lineHeight: 1.2, mb: 1.25 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function P({ children }: { children: ReactNode }) {
  return <Typography sx={{ ...BODY, fontSize: 15, mb: 1.5, maxWidth: 660 }}>{children}</Typography>;
}

function Title({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 0.5, "& svg": { fontSize: 20, color: tokens.brass } }}>
      {icon}
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: 16.5, letterSpacing: "-0.01em" }}>{children}</Typography>
    </Stack>
  );
}

function Tag({ children, color = "neutral" }: { children: ReactNode; color?: "neutral" | "green" | "red" }) {
  const palette = {
    neutral: { bg: "#F5F3EF", fg: "#221D17" },
    green: { bg: "#EDF5F0", fg: "#1E6E4B" },
    red: { bg: "#FAEFEC", fg: "#A8382D" },
  }[color];
  return (
    <Box component="span" sx={{ display: "inline-block", px: 0.9, py: 0.2, borderRadius: "6px", fontSize: 12.5, fontWeight: 600, bgcolor: palette.bg, color: palette.fg, whiteSpace: "nowrap" }}>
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
    // Each step stands inside the one above it.
    <Box sx={{ ...CARD, maxWidth: 760, overflow: "hidden" }}>
      {steps.map((step, index) => (
        <Stack
          key={step.title}
          direction="row"
          alignItems="center"
          gap={1.25}
          sx={{ pl: { xs: 1.5 + index * 1.5, sm: 2 + index * 3.5 }, pr: 1.5, py: 1.1, borderTop: index ? `1px solid ${tokens.line}` : 0 }}
        >
          <Monogram size={34} sx={{ "& svg": { fontSize: 19 } }}>{step.icon}</Monogram>
          <Box sx={{ minWidth: 0, display: { sm: "flex" }, alignItems: "baseline", columnGap: 1.25 }}>
            <Typography component="h3" sx={{ flexShrink: 0, fontWeight: 700, fontSize: 15 }}>{step.title}</Typography>
            <Typography sx={{ fontSize: 13.5, color: "text.secondary", lineHeight: 1.45 }}>{step.text}</Typography>
          </Box>
        </Stack>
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
    <Box sx={parts(3)}>
      {rules.map((rule) => (
        <Box key={rule.type}>
          <Title>{rule.type}</Title>
          <Typography sx={{ fontSize: 13.5, color: "text.secondary", mb: 1.25 }}>{rule.who}</Typography>
          <Stack spacing={0.75} sx={{ mb: 1.25 }}>
            <Stack direction="row" spacing={1} alignItems="center"><Tag color="red">Dr</Tag><Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>{rule.dr}</Typography></Stack>
            <Stack direction="row" spacing={1} alignItems="center"><Tag color="green">Cr</Tag><Typography sx={{ fontSize: 14.5, fontWeight: 600 }}>{rule.cr}</Typography></Stack>
          </Stack>
          <Typography sx={{ fontSize: 13.5, color: "#5C5245", lineHeight: 1.5 }}>{rule.eg}</Typography>
        </Box>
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
  const wide = { display: { xs: "none", sm: "table-cell" } };
  return (
    <Box sx={{ ...CARD, overflow: "hidden", maxWidth: 760 }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: `1px solid ${tokens.line}` }}>
        <Monogram size={36} name="SBI Savings" />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.25 }}>SBI Savings</Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>Account</Typography>
        </Box>
        <Typography sx={{ fontWeight: 700, color: "#1E6E4B" }}>₹41,800.00 Dr</Typography>
      </Stack>
      <Box
        component="table"
        sx={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: { xs: 12.5, sm: 13.5 },
          "& th": { py: 0.9, px: { xs: 1.5, sm: 2 }, textAlign: "left", fontSize: 12.5, fontWeight: 600, color: "text.secondary", bgcolor: tokens.soft },
          "& td": { py: 0.9, px: { xs: 1.5, sm: 2 }, borderTop: "1px solid #F0EDE7", whiteSpace: "nowrap" },
          "& .num": { textAlign: "right" },
        }}
      >
        <thead>
          <tr>
            <Box component="th" sx={wide}>Date</Box>
            <th>Particulars</th>
            <th className="num">Debit (Dr)</th>
            <th className="num">Credit (Cr)</th>
            <Box component="th" className="num" sx={wide}>Balance</Box>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date + row.text}>
              <Box component="td" sx={{ ...wide, color: "text.secondary" }}>{row.date}</Box>
              <td>
                <Box component="span" sx={{ fontWeight: 600 }}>{row.text}</Box>
                <Box component="span" sx={{ display: { xs: "block", sm: "none" }, color: "text.secondary" }}>{row.date}</Box>
              </td>
              <td className="num" style={{ color: "#1E6E4B", fontWeight: 600 }}>{row.dr}</td>
              <td className="num" style={{ color: "#A8382D", fontWeight: 600 }}>{row.cr}</td>
              <Box component="td" className="num" sx={{ ...wide, fontWeight: 700 }}>{row.bal}</Box>
            </tr>
          ))}
        </tbody>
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
    <Stack spacing={1.5}>
      {sides.map((side) => (
        <Box key={side.side} sx={{ ...CARD, px: { xs: 1.75, md: 2.25 }, pt: 1.5, pb: 0.75 }}>
          <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={0.75} sx={{ mb: 1 }}>
            <Title>{side.title}</Title>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              <Tag>{side.where}</Tag>
              <Tag color={side.note.includes("Dr") ? "red" : "green"}>{side.note}</Tag>
            </Stack>
          </Stack>
          <Box sx={{ display: "grid", columnGap: 3, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}>
            {DEFAULT_GROUPS.filter((group) => group.side === side.side).map((group) => (
              <Box key={group.slug} sx={{ py: 1, borderTop: `1px solid ${tokens.line}` }}>
                <Typography component="h4" sx={{ fontWeight: 600, fontSize: 14.5 }}>{group.name}</Typography>
                <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.45 }}>
                  {group.description} Like {group.examples.join(", ")}.
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

function Shortcuts() {
  return (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, mt: 1.5 }}>
      {SHORTCUT_GROUPS.map((group) => (
        <Box key={group.title} sx={{ ...CARD, px: 2, py: 1.5, minWidth: 0 }}>
          <Typography component="h3" sx={{ fontWeight: 700, fontSize: 15, mb: 0.5 }}>{group.title}</Typography>
          <ShortcutTable rows={group.rows} />
        </Box>
      ))}
    </Box>
  );
}

/** Lines that open one by one: the page stays short enough to look through. */
function Answers({ children }: { children: ReactNode }) {
  return <Box sx={{ ...CARD, maxWidth: 760, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${tokens.line}` } }}>{children}</Box>;
}

function Answer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      component="details"
      sx={{
        "& summary": { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, minHeight: 48, px: { xs: 1.75, md: 2.25 }, py: 1, cursor: "pointer", fontWeight: 600, fontSize: 15, lineHeight: 1.35, listStyle: "none" },
        "& summary::-webkit-details-marker": { display: "none" },
        "& summary:hover": { bgcolor: tokens.hover },
        "& summary:focus-visible": { outlineOffset: -2 },
        "& summary::after": { content: '""', flexShrink: 0, width: 8, height: 8, mr: 0.5, borderRight: "1.75px solid", borderBottom: "1.75px solid", borderColor: tokens.muted, transform: "translateY(-2px) rotate(45deg)", transition: "transform .2s" },
        "&[open] summary::after": { transform: "translateY(2px) rotate(225deg)" },
      }}
    >
      <summary>{title}</summary>
      <Typography sx={{ ...BODY, px: { xs: 1.75, md: 2.25 }, pb: 1.75, maxWidth: 700 }}>{children}</Typography>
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
    <Box sx={{ minHeight: "100dvh", bgcolor: "#F6F5F2" }}>
      <Box sx={{ color: "#F6F1E7", background: tokens.umberGradient }}>
        <Container maxWidth="lg" sx={{ pt: { xs: 1.5, md: 2.5 }, pb: { xs: 2.5, md: 5 } }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: { xs: 3, md: 5 } }}>
            <Stack direction="row" spacing={1.25} alignItems="center" component={Link} href="/" sx={{ color: "inherit", textDecoration: "none" }}>
              <BrandMark size={36} />
              <Typography noWrap sx={{ fontWeight: 700, fontSize: 17 }}>RNG Books</Typography>
            </Stack>
            <Button component={Link} href="/" variant="contained" color="secondary" size="small" startIcon={<ArrowBack />} sx={{ whiteSpace: "nowrap", flexShrink: 0 }}>
              Open the app
            </Button>
          </Stack>
          <Typography component="h1" sx={{ fontWeight: 700, fontSize: { xs: 28, md: 42 }, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
            Your books, the Indian way
          </Typography>
          <Typography sx={{ mt: 1, fontSize: { xs: 15, md: 17 }, color: "rgba(246,241,231,.8)", maxWidth: 600, lineHeight: 1.55 }}>
            How RNG Books is laid out, what Dr and Cr mean on every screen, the standard groups it sets up, and the golden rules behind them.
          </Typography>
        </Container>
      </Box>
      {/* Wide screens have the list of sections beside the text. */}
      <Stack
        component="nav"
        aria-label="On this page"
        direction="row"
        sx={{ display: { md: "none" }, gap: 0.75, px: 2, py: 1.25, overflowX: "auto", borderBottom: `1px solid ${tokens.line}`, bgcolor: "#fff", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
      >
        {sections.map((section) => (
          <ButtonBase
            key={section.id}
            component="a"
            href={"#" + section.id}
            sx={{ flexShrink: 0, px: 1.5, height: 38, borderRadius: "8px", fontSize: 14, fontWeight: 600, border: `1px solid ${tokens.edge}`, bgcolor: "#fff", color: "#43382C" }}
          >
            {section.label}
          </ButtonBase>
        ))}
      </Stack>

      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "210px minmax(0, 1fr)" }, gap: { md: 5 } }}>
          <Box component="nav" aria-labelledby="docs-sections" sx={{ display: { xs: "none", md: "block" } }}>
            <Box sx={{ position: "sticky", top: 24 }}>
              <Typography id="docs-sections" sx={{ fontSize: 13, fontWeight: 600, color: "text.secondary", mb: 0.75, px: 1.25 }}>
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
                      border: "1px solid transparent",
                      borderRadius: "8px",
                      fontSize: 14,
                      fontWeight: 500,
                      color: "text.secondary",
                      "&:hover": { color: "text.primary" },
                      ...(active === section.id ? { fontWeight: 600, color: "text.primary", bgcolor: "#fff", borderColor: tokens.line, boxShadow: tokens.shadowSm } : null),
                    }}
                  >
                    {section.label}
                  </ButtonBase>
                ))}
              </Stack>
            </Box>
          </Box>

          <Box>
            <Section id="start" title="How the app is organised">
              <P>
                Everything lives inside a <b>company</b> (a person, an HUF or a firm). Each company has one or more <b>financial years</b>.
                Inside a year you keep <b>groups</b>, the <b>books</b> under them, and the <b>entries</b> that move money between two books.
              </P>
              <Hierarchy />
            </Section>

            <Section id="books" title="Accounts and ledgers">
              <Box sx={parts(2)}>
                <Box>
                  <Title icon={<AccountBalanceWalletOutlined />}>Accounts</Title>
                  <Typography sx={BODY}>
                    What you own or owe: cash, bank, FD, PPF, shares, property, loans, debtors and creditors.
                    They sit under <b>Balance Sheet</b> groups and carry forward into the next year.
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}><Tag color="green">Money in → Dr</Tag><Tag color="red">Money out → Cr</Tag></Stack>
                </Box>
                <Box>
                  <Title icon={<MenuBookOutlined />}>Ledgers</Title>
                  <Typography sx={BODY}>
                    Where money came from or went: salary, interest, rent, expenses and drawings.
                    They sit under <b>Capital A/c</b> groups; their total closes into capital at year end.
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}><Tag color="green">Income → Cr</Tag><Tag color="red">Expense → Dr</Tag></Stack>
                </Box>
              </Box>
            </Section>

            <Section id="indian" title="Indian accounting in one page">
              <P>
                Indian double-entry splits every account into three types. Each type has its own <b>golden rule</b> for which side is
                debited and which is credited. Every entry has one Dr and one Cr of the same amount, so the books always balance.
              </P>
              <GoldenRules />
              <Box sx={{ mt: 1.5, px: { xs: 1.75, md: 2.25 }, py: 1.75, borderRadius: "12px", bgcolor: tokens.wash }}>
                  <Title>Modern rule, same result</Title>
                  <Typography sx={BODY}>
                    Assets and expenses increase with a <b>Dr</b>. Liabilities, capital and income increase with a{" "}
                    <b>Cr</b>. Use whichever rule you find easier; RNG Books shows the same Dr and Cr either way.
                  </Typography>
              </Box>
            </Section>

            <Section id="drcr" title="How Dr and Cr show in RNG Books">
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

            <Section id="statements" title="Statements">
              <Box sx={parts(2)}>
                <Box>
                  <Title>Balance Sheet</Title>
                  <Typography sx={BODY}>
                    Horizontal Indian format: <b>Liabilities</b> (with Capital A/c) on the left, <b>Assets</b> on the right.
                    The difference shows as <i>Surplus</i> or <i>Short</i> so both sides total the same.
                  </Typography>
                </Box>
                <Box>
                  <Title>Capital A/c</Title>
                  <Typography sx={BODY}>
                    Opening capital and incomes on the <b>Cr</b> side; drawings, expenses and losses on the <b>Dr</b> side.
                    The closing figure moves to the Balance Sheet.
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ mt: 1.5 }}>
                <P>
                  Tap any book or group in a statement for a quick look at its last 10 entries, then open the full statement only if you need it.
                </P>
              </Box>
            </Section>

            <Section id="defaults" title="Standard groups">
              <P>
                New financial years start with these common Indian heads, so you can add books straight away. For an older year, open
                <b> Groups</b> and use <b>Add standard groups</b>. Rename, move or delete any of them; only Balance Sheet and Capital A/c are fixed.
              </P>
              <DefaultGroupsGrid />
            </Section>

            <Section id="tasks" title="Everyday tasks">
              <Answers>
                <Answer title="Start a company and year">From Companies press New company, then Add year. Later years come from the + button with the next year on it, which asks you to lock the old year first and then carries every closing balance forward.</Answer>
                <Answer title="Add books">Use New → Account for cash, bank and assets, New → Ledger for incomes, expenses and parties. Pick a standard group for each, then the opening balance: CR adds to the book, DR takes away. For a whole list at once use New → Many ledgers, or the list button on a group&apos;s preview: pick the group and paste the names, one per line. To move a book to another group later, press its pencil (Edit) and pick the group. Accounts and Ledgers list every group with its books and balances in columns. Use the sort buttons for name, balance, entries or last entry, type in the filter to find a book, and click a group to open or close it. Account to account lists money moved between your own accounts, each as a double entry (the account that got the money Dr, To the one it left), with the net balance of each account; the net of all of them is always zero. Clicking a book shows a quick preview with a button for the whole book<KeyboardOnly>; Shift + click opens the book itself</KeyboardOnly>. A book page shows a summary by book on top, each book once with its net amount: Dr on the left, Cr on the right.</Answer>
                <Answer title="Post an entry">Press New entry: it is on every page, and beside each open year on Companies, so an entry is one press away. On a phone type the amount, choose DR or CR, then tap the linked book; the books you use most with that account come first. A book that is not there yet can be made on the spot: type its name and press New ledger or New account<KeyboardOnly> (Alt + C makes a ledger)</KeyboardOnly>. <KeyboardOnly>N opens the form on any page. Enter moves to the next box and Ctrl + Enter saves. </KeyboardOnly>Dates can be typed short: 5 is the 5th of this month, 5/4 is 5 April, T is today. The amount can be a sum like 1250*12 or 1000+18%, and the button in the Amount box opens the calculators. <KeyboardOnly>+ or C makes it CR, − or D makes it DR; in the amount box, Shift + ↑ makes it CR and Shift + ↓ makes it DR. </KeyboardOnly>With Next entry ticked the form stays open for the next one. In search you can type “rent 45000” to post straight away. In a book and on Entries, click a column heading to sort by it.</Answer>
                <Answer title="One payment for several heads">Press Split beside the linked book, then pick a book and type an amount on each line. A line left without an amount gets the rest, and the foot says when all of it adds up. Less TDS, discount adds a line that is taken off, such as a bill of 50,000 paid as 45,000 with 5,000 held back as TDS. The books keep one entry for each head, and they are changed, copied and deleted together as one payment.</Answer>
                <Answer title="One entry in two companies">For money between you and your firm, or you and your HUF, press Also in another company in New entry. The company and its two books are filled in from what you did before; check them and save, and the entry is in both. Change or delete it in one and the other follows. The other company needs the same year, not locked. The attachments stay with the first one.</Answer>
                <Answer title="Fix an entry">Click an entry (tap it on a phone). You can change both books, the date, the amount, the type and the narration. It keeps its serial number; it moves only when the new date belongs somewhere else. In a book on a phone, tap the Dr / Cr box of an entry to select it.</Answer>
                <Answer title="Import from Excel">Download the template from Entries (or from a book), pick Book and Link Book from the dropdown, write the amount in CR or DR, then Import Excel. If the file has a name that is not a book yet, the import lists it: say Account or Ledger and press Create. It goes in Imported Accounts or Imported Ledgers; move it to its real group later with Edit.</Answer>
                <Answer title="Get a PDF or Excel">Press Report, pick the period (the whole year, a quarter or a month), choose the full year, this book or your own mix, then PDF or Excel. In your own mix, Combined summary, Separate summary and Every entry are separate choices, and so are the index page and the account to account list. With Entries under each head on, the combined summary shows how each total is made: the Dr side and then the Cr side, every head in a box of its own with its total and the entries that make it. Each entry has its date, both books (From IOB to Food, By Fees in IOB) and narration, and a minus if it went the other way. The PDF shows statements with books under their groups, then the accounts, the account to account list and the ledgers. Entries are in two columns, and every page shows the dates. For a quarter or month, books show only that period&apos;s entries with the balance brought forward, and the Balance Sheet is as on its last day. The Excel file has the Balance Sheet, Trial Balance and every entry, ready for your CA.</Answer>
                <Answer title="Send a party its statement">Open the party&apos;s ledger, press Report, make the PDF, then Share on WhatsApp. On a phone the file itself is shared; on a computer WhatsApp opens and you attach the file from downloads.</Answer>
                <Answer title="Copy, delete and undo">The ⋮ menu of an entry has Copy entry, Repeat every month or year, Add attachment and Delete. After a delete you have 8 seconds to press Undo. To delete many at once, tick them in a book and press Delete in the bar below. The red sweep button in a book&apos;s toolbar deletes every entry of that book except its opening balance. Undo works for these too. If you save an entry that is already in the books, the app asks once more.</Answer>
                <Answer title="Repeat rent, EMI, LIC or school fees">On Entries press Repeating entries and add each one once, or choose Repeat every month or year in the ⋮ menu of an entry you already have. It can come every month, every 3 or 6 months, or once a year. Then pick the month and press Add; a month that is already posted cannot be posted twice. For a loan EMI press Split, pick the loan and the interest book, and type the yearly rate for the interest, such as 9.5%: each time the interest is worked out on what is still owed and the rest goes to the loan. With notifications on you are reminded on the day, and a week before for what does not come every month.</Answer>
                <Answer title="Interest on a loan">Open the book of the person or the loan and press Interest. Type the rate, % a year or ₹ on 100 a month, and the days. It is worked out on what was owed on each day, so part payments count from their own date; Working shows every line. Make the entry puts it in the books with the days in the narration, and next time it starts from the day after.</Answer>
                <Answer title="Balance confirmation letter">Open a party&apos;s book and press Balance confirmation. Type the name for the letter if the book is called something else, pick the date, and you get a PDF letter with the balance in figures and words, your PAN and theirs, a place for both to sign, and all entries if you want them. Share it from the same window.</Answer>
                <Answer title="Calculators">Calculators is in the menu, on a phone in your account menu. There is an adding machine that keeps its paper tape, GST added or taken out, TDS for the bill you pay or the one you are paid, interest between two dates, loan EMI year by year, FD and RD, depreciation with half the rate under 180 days, percent, cost and price, days and due date, an amount in words in English and Hindi, and a cash count by notes against your Cash book. Copy gives the working as text, and New entry carries the answer into the books: an EMI comes in two lines, loan and interest. The rates are those of FY 2026-27; type over any that is different for you.</Answer>
                <Answer title="Match with the bank">Open the bank account and press Match bank. Choose the statement from your bank: PDF, Excel (also the old .xls) or CSV. If the PDF has a password, type it there; it is not kept. You see what matches, what is missing in your books, and where the amount differs. For the missing lines the other book is filled in from your earlier entries; check them, pick a book for the rest and add them together. A scanned PDF, which is only a photo, cannot be read. The file stays on your device. Below the match, the Bank reconciliation (BRS) on the statement&apos;s last day explains the gap: cheques not yet presented, deposits not yet credited, bank charges and interest not in books. Press PDF to keep it. Put the cheque or UPI number in the Cheque / UPI ref box of an entry and the match pairs it even when dates differ.</Answer>
                <Answer title="See months and compare years">Monthly shows money in and out for each month, for all accounts or one. Compare with last year lists the ledgers that changed the most. Where the money went shows the five biggest expenses, and Cash flow splits cash and bank into day-to-day, assets, and loans and drawings.</Answer>
                <Answer title="Keep the bill or receipt with an entry">Press Take photo or Add attachment while making the entry, or choose Add attachment in the ⋮ menu of an entry made before. Photos and PDFs, up to 5 per entry. Sending them needs the internet. On an Android phone with the app installed there is a shorter way: press Share on a payment screenshot in PhonePe, GPay or your gallery and pick RNG Books. New entry opens with it attached. The amount, the name, the date and the UPI number are read from a payment screenshot on your own device and filled in, also when you add one in the form; check them before you save.</Answer>
                <Answer title="Take a backup">On Companies press Backup on a company to save all its years in one file. Restore adds that file as a new company and never overwrites anything. Attachments are not part of the file. Besides this, a copy of every company is saved in the cloud once a week when you open the app; the clock button on a company lists the last four with their time, to open or restore, and uploads a downloaded file too. To bring back only some entries, open the year, then Check books, then Get entries back.</Answer>
                <Answer title="Install on your phone">Open your account menu (the round letter, top right) and choose Install app. RNG Books then opens full screen from your home screen, also without internet, and new versions come by themselves. Press and hold its icon for New entry and Entries.</Answer>
                <Answer title="Check the books before closing the year">Check books tries its rules on every book, every group with the groups under it, and every month, often over a thousand checks, and lists likely mistakes: an entry that does not agree in its two books, a Balance Sheet that does not agree, dates outside the year, suspense not cleared, cash below zero, balances on the wrong side, cash over the tax limits (from April 2026 s.36(4), 185, 186 and 188; before that s.40A(3), 269SS, 269ST and 269T), rent and fees to look at for TDS, entries posted twice or with the same cheque or UPI ref, an amount far above the usual or with its digits mixed up, a cheque number missing in between, a month missed in rent, EMI, SIP or your repeating entries, a narration that names another ledger, an entry with CR and DR swapped, days or banks with nothing entered, bank or loan interest not entered, depreciation not posted, an asset, a deposit or a whole EMI put as an expense, assets with no bill, a wrong PAN or IFSC, big entries with no narration and more. Click an entry in the list to fix it there. If a line is right as it is, press ✓ to mark it fine, or write a comment on it; marked lines move to a list below and come back if the entry changes. The year-end checklist beside it shows what is still open.</Answer>
                <Answer title="See past changes of an entry">The ⋮ menu of an entry has History: each earlier version, with what changed highlighted. The last 10 changes are kept.</Answer>
                <Answer title="Work without internet">The years you open are kept on this device, so they open at once, also without internet. Every entry is on the screen and on the device as soon as you save it, and goes to the server behind it. Without internet it waits on the device and is sent when the connection is back; a note at the bottom tells you when all is saved. Two devices can work in the same year: the new entries of both are kept. If you change or delete an entry without internet and another device has saved something meanwhile, that one change is not made and a note says so, so that nothing is overwritten. Do not clear the browser data while changes are waiting.</Answer>
                <Answer title="Get notifications">Open your account menu (your name at the foot of the sidebar, or the round letter at the top right) and choose Notifications. Pick what to be told about: repeating entries that are due, a daily reminder at your time when no entry was made that day, and reports or offline changes that finish while the app is in the background. The settings are for this device only.</Answer>
                <Answer title="Lock the app with your fingerprint">Choose App lock in your account menu and switch it on. RNG Books then asks for the fingerprint, face or PIN of this device before it shows the books, once it was closed or in the background for a minute; set another time there if you like. Lock now in the same menu locks it at once. If the device does not know you, your RNG Books password opens the app. The lock is for this device only.</Answer>
              </Answers>
            </Section>

            <KeyboardOnly><Section id="shortcuts" title="Keyboard shortcuts">
              <Typography sx={{ fontSize: 14.5, color: "#43382C", maxWidth: 760 }}>Press ? anywhere in a company to see this list. Single keys like N or / do nothing while you type in a box.</Typography>
              <Shortcuts />
            </Section></KeyboardOnly>

            <Section id="faq" title="Questions">
              <Answers>
                <Answer title="Why does my bank show Dr when it has money?">In Indian books a bank or cash account is a real (asset) account. Money held there is a debit balance, so a healthy bank account reads Dr.</Answer>
                <Answer title="What is the difference between an account and a ledger here?">Accounts are Balance Sheet items you own or owe. Ledgers are the Capital A/c side: incomes, expenses and drawings that close into capital.</Answer>
                <Answer title="What does “Show as one total line in statements” on a group do?">When it is on, the Balance Sheet or Capital A/c shows that group as a single line with its total, and the group gets its own small statement below with every book in it. When it is off, each book of the group appears on its own line in the main statement. Use it for groups with many small books, like Sundry Debtors or Indirect Expenses.</Answer>
                <Answer title="I forgot my password. What now?">On the sign-in page press Forgot password and enter your email. You get a link to set a new one. Look in spam if it does not arrive.</Answer>
                <Answer title="Can I change a closed year?">You can lock and unlock the latest year from ⋮ on its company. Once the next year has started, the old one can never be unlocked, so its figures stay as filed. Its closing balances become the new year&apos;s opening balances.</Answer>
                <Answer title="Do the standard groups change my existing data?">No. They are only added to new years, or when you press Add standard groups. Names already in use are skipped.</Answer>
              </Answers>
            </Section>

            <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" gap={1.5} sx={{ ...CARD, p: { xs: 1.75, md: 2.25 } }}>
              <Box>
                <Title>Ready to keep books?</Title>
                <Typography sx={BODY}>{hasKeyboard ? `Press ${formatShortcut("ctrl+k")}` : "Press Search"} anywhere in the app to find a book in a second.</Typography>
              </Box>
              <Button component={Link} href="/" endIcon={<ArrowForward />} variant="contained" sx={{ flexShrink: 0 }}>
                Open the app
              </Button>
            </Stack>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
