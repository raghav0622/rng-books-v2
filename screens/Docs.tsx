"use client";

import { Box, ButtonBase, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { Block, BlockHead, BlockTitle, ChipText, chip, chipWords, chips, inColour } from "@/core/group/Block";
import { Wall, useRoom } from "@/core/group/Wall";
import { groupColours } from "@/core/group/colours";
import { DEFAULT_GROUPS, type DefaultGroup, defaultGroupId, makeDefaultGroups } from "@/core/group/defaults";
import { TOPICS, type Task } from "@/core/help/tasks";
import { ShortcutBlocks } from "@/core/keyboard/ShortcutsHelp";
import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { BrandMark } from "@/core/layout/BrandMark";
import { HEADER_HEIGHT, pageRoom, room } from "@/core/layout/constants";
import Link from "@/core/navigation/Link";
import { figure, heading, tokens, topBar, tray, trayLine } from "@/core/theme/theme";
import { balanceColor } from "@/core/utils/drcr";
import { Button, DialogContent, DialogTitle } from "@mui/material";
import { type ReactNode, useEffect, useState } from "react";

const SECTIONS = [
  { id: "tasks", label: "Everyday tasks" },
  { id: "rules", label: "Golden rules" },
  { id: "drcr", label: "Dr and Cr" },
  { id: "groups", label: "Statements and groups" },
  { id: "shortcuts", label: "Shortcuts" },
];
type Sections = typeof SECTIONS;

const GAP = 6;
const colours = groupColours(makeDefaultGroups());
/** The colour a standard group has in the app. */
const tone = (slug: string) => colours.get(defaultGroupId(slug));
const words = { fontSize: 14, lineHeight: 1.45, color: tokens.inkSoft, "& b": { fontWeight: 650, color: tokens.ink } } as const;
/** Blocks beside each other, all of one height; so many at the most. */
const beside = (most: number, least: number) => ({ display: "grid", gap: `${GAP}px`, gridTemplateColumns: `repeat(auto-fill, minmax(max(min(100%, ${least}px), calc((100% - ${(most - 1) * GAP}px) / ${most})), 1fr))` }) as const;

/* ---------- the frame ---------- */

/** The section that is read now. */
function useReading(sections: Sections) {
  const [id, setId] = useState("");
  useEffect(() => {
    const watch = new IntersectionObserver(
      (entries) => {
        const here = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (here) setId(here.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    sections.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) watch.observe(element);
    });
    return () => watch.disconnect();
  }, [sections]);
  return id;
}

const jump = { flexShrink: 0, height: { xs: 36, md: 32 }, px: 1.5, borderRadius: "11px", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", color: tokens.inkSoft } as const;

function Bar({ sections }: { sections: Sections }) {
  const reading = useReading(sections);
  return (
    <Box component="header" sx={{ ...topBar, position: "sticky", top: 0, zIndex: 10 }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ ...room, height: { xs: HEADER_HEIGHT.phone, md: HEADER_HEIGHT.wide } }}>
        <Stack direction="row" gap={1.25} alignItems="center" component={Link} href="/" sx={{ flex: 1, minWidth: 0, color: "inherit", textDecoration: "none" }}>
          <BrandMark />
          <Typography noWrap sx={{ ...heading, fontSize: 18 }}>RNG Books</Typography>
        </Stack>
        {/* A narrower screen has them under the title. */}
        <Stack component="nav" aria-label="On this page" direction="row" gap={0.25} sx={{ display: { xs: "none", lg: "flex" } }}>
          {sections.map(({ id, label }) => (
            <ButtonBase key={id} component="a" href={"#" + id} sx={{ ...jump, "&:hover": { bgcolor: tokens.soft }, ...(reading === id ? { bgcolor: tokens.glow, color: tokens.ink } : null) }}>
              {label}
            </ButtonBase>
          ))}
        </Stack>
        <Button component={Link} href="/" variant="contained" size="small" sx={{ flexShrink: 0, height: 40 }}>
          Open the app
        </Button>
      </Stack>
    </Box>
  );
}

function Section({ id, title, text, children }: { id: string; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <Box component="section" id={id} aria-labelledby={`${id}-title`} sx={{ pt: { xs: 2.5, md: 3.5 }, scrollMarginTop: { xs: HEADER_HEIGHT.phone - 12, md: HEADER_HEIGHT.wide - 20 } }}>
      <Box sx={{ px: 0.5, pb: 1 }}>
        <Typography id={`${id}-title`} component="h2" sx={{ ...heading, fontSize: { xs: 22, md: 25 }, lineHeight: 1.2 }}>{title}</Typography>
        {text ? <Typography sx={{ ...words, mt: "2px", maxWidth: 860 }}>{text}</Typography> : null}
      </Box>
      {children}
    </Box>
  );
}

/* ---------- what lies in what ---------- */

const LEVELS = [
  { name: "Company", text: "a person, an HUF or a firm, known by its PAN", ground: "#EBE8E3" },
  { name: "Financial year", text: "1 April to 31 March, locked once it is closed", ground: "#F0EDE9" },
  { name: "Group", text: "a head like Bank Accounts or Indirect Expenses", ground: "#F5F4F1" },
  { name: "Book", text: "an account or a ledger: SBI Savings, Electricity", ground: "#FAF9F7" },
  { name: "Entry", text: "money from one book to another, Dr in one and Cr in the other", ground: "#FFFFFF" },
];

/** Each lies in the one before it, as in the app. */
function Nested({ level = 0 }: { level?: number }) {
  const { name, text, ground } = LEVELS[level];
  return (
    <Box sx={{ p: "6px 6px 6px", borderRadius: `${20 - level * 2.5}px`, bgcolor: ground }}>
      <Typography component="p" sx={{ ...words, px: "7px", pb: level < LEVELS.length - 1 ? "5px" : 0, lineHeight: 1.35 }}>
        <b>{name}</b>, {text}
      </Typography>
      {level < LEVELS.length - 1 ? <Nested level={level + 1} /> : null}
    </Box>
  );
}

function Top({ sections }: { sections: Sections }) {
  return (
    <Box sx={{ display: "grid", gap: { xs: 1.5, md: 3 }, alignItems: "center", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, pt: { xs: 0.5, md: 1.5 } }}>
      <Box sx={{ px: 0.5 }}>
        <Typography component="h1" sx={{ ...heading, fontSize: { xs: 31, sm: 36, lg: 46 }, lineHeight: 1.05 }}>Your books, the Indian way</Typography>
        <Typography sx={{ ...words, fontSize: { xs: 15, md: 16 }, mt: 1, maxWidth: 560 }}>
          How to do each thing in RNG Books, what Dr and Cr mean on every screen, and the groups a new year starts with.
        </Typography>
        <Stack component="nav" aria-label="On this page" direction="row" flexWrap="wrap" gap="4px" sx={{ display: { lg: "none" }, mt: 1.5, "& > *": { flex: { xs: "1 1 auto", sm: "0 0 auto" } } }}>
          {sections.map(({ id, label }) => (
            <ButtonBase key={id} component="a" href={"#" + id} sx={{ ...jump, bgcolor: tokens.soft, "&:hover": { bgcolor: tokens.softOver } }}>
              {label}
            </ButtonBase>
          ))}
        </Stack>
      </Box>
      <Nested />
    </Box>
  );
}

/* ---------- everyday tasks ---------- */

const LOADS = TOPICS.map((topic) => ({ id: topic.title, name: topic.title, least: 240, cards: topic.tasks.map((task) => ({ name: task.title })) }));

/** A card for each thing to do, as those of the books; pressed, it says how. */
function Tasks() {
  const { ref, width } = useRoom();
  const [task, setTask] = useState<Task | null>(null);
  return (
    <Box ref={ref}>
      <Wall loads={LOADS} width={width}>
        {(index) => (
          <Block colour={tone(TOPICS[index].tone)} aria-label={TOPICS[index].title}>
            <BlockHead name={TOPICS[index].title} />
            <Box sx={chips}>
              {TOPICS[index].tasks.map((one) => (
                <ButtonBase key={one.title} aria-haspopup="dialog" onClick={() => setTask(one)} sx={{ ...chip, ...chipWords, minHeight: 38 }}>
                  <ChipText name={one.title} />
                </ButtonBase>
              ))}
            </Box>
          </Block>
        )}
      </Wall>
      {task ? (
        <Dialog open onClose={() => setTask(null)} fullWidth maxWidth="xs">
          <DialogTitle>
            {task.title}
            <CloseButton onClick={() => setTask(null)} />
          </DialogTitle>
          <DialogContent>
            <Box component="ul" sx={{ ...tray, m: 0, mb: 1, listStyle: "none" }}>
              {task.points.map((point, index) => (
                <Box component="li" key={index} sx={{ ...words, ...trayLine, px: 1.5, py: 1.1, fontSize: 14.5, "&:empty": { display: "none" } }}>{point}</Box>
              ))}
            </Box>
          </DialogContent>
        </Dialog>
      ) : null}
    </Box>
  );
}

/* ---------- the rules ---------- */

/** Dr or Cr with what it means there: green where the book gains, red where it loses. */
function Side({ dc, good, children }: { dc: "Dr" | "Cr"; good: boolean; children: ReactNode }) {
  return (
    <Box sx={{ ...trayLine, flex: "1 1 130px", minWidth: 0, px: 1.25, py: 0.75, bgcolor: "var(--tint)", color: tokens.ink }}>
      <Typography component="span" sx={{ ...figure, display: "block", fontSize: 17, fontWeight: 750, lineHeight: 1.2, color: balanceColor(good ? 1 : -1) }}>{dc}</Typography>
      <Typography component="span" sx={{ display: "block", fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{children}</Typography>
    </Box>
  );
}

const RULES: { name: string; tone: string; text: ReactNode; dr: string; cr: string; drGood: boolean; crGood: boolean; example?: string }[] = [
  { name: "Accounts", tone: "bank-accounts", text: "What you own or owe: cash, bank, deposits, property, loans, debtors and creditors. They are on the Balance Sheet and go on into the next year.", dr: "Money in", cr: "Money out", drGood: true, crGood: false },
  { name: "Ledgers", tone: "indirect-expenses", text: "Where money came from and went: salary, interest, rent, expenses, drawings. They are in Capital A/c and close into capital at the year end.", dr: "Expense", cr: "Income", drGood: false, crGood: true },
  { name: "The modern rule", tone: "sundry-debtors", text: "The same result, said shorter. Use whichever is easier for you: the app shows the same Dr and Cr either way.", dr: "Assets and expenses go up", cr: "Liabilities, capital and incomes go up", drGood: true, crGood: true },
  { name: "Personal account", tone: "deposits-asset", text: "People, firms, banks, HUFs.", dr: "The receiver", cr: "The giver", drGood: true, crGood: false, example: "₹5,000 paid to Ramesh: Ramesh A/c Dr, Cash A/c Cr." },
  { name: "Real account", tone: "fixed-assets", text: "What you own: cash, FD, gold, car, shares.", dr: "What comes in", cr: "What goes out", drGood: true, crGood: false, example: "Gold bought for ₹50,000 from the bank: Gold A/c Dr, Bank A/c Cr." },
  { name: "Nominal account", tone: "direct-incomes", text: "Incomes, expenses, gains, losses.", dr: "Expenses and losses", cr: "Incomes and gains", drGood: false, crGood: true, example: "FD interest of ₹2,000: Bank A/c Dr, Interest A/c Cr." },
];

function Rules() {
  return (
    <Box sx={beside(3, 262)}>
      {RULES.map((rule) => (
        <Block key={rule.name} colour={tone(rule.tone)} aria-label={rule.name}>
          <BlockTitle>{rule.name}</BlockTitle>
          <Typography sx={{ ...words, px: "5px", pb: "7px" }}>{rule.text}{rule.example ? <> {rule.example}</> : null}</Typography>
          <Box sx={{ mt: "auto", display: "flex", flexWrap: "wrap", gap: "3px" }}>
            <Side dc="Dr" good={rule.drGood}>{rule.dr}</Side>
            <Side dc="Cr" good={rule.crGood}>{rule.cr}</Side>
          </Box>
        </Block>
      ))}
    </Box>
  );
}

/* ---------- Dr and Cr on the screen ---------- */

const SEEN: { says: string; good?: boolean; means: string }[] = [
  { says: "₹41,800.00 Dr", good: true, means: "on a bank account: money in the bank" },
  { says: "₹12,400.00 Cr", good: false, means: "on a bank account: overdrawn" },
  { says: "₹3,200.00 Dr", good: false, means: "on an expense ledger: spent" },
  { says: "₹17,500.00 Cr", good: true, means: "on an income ledger: earned" },
  { says: "From Salary", means: "the Dr side of a book: the money came from Salary" },
  { says: "To Electricity", means: "the Cr side: the money went to Electricity" },
  { says: "SBI Savings Dr, From Salary", means: "an entry by itself: into SBI Savings, from Salary" },
  { says: "To and By in the PDF and Excel", means: "the words of a ledger: To on the Dr side, By on the Cr side" },
  { says: "In your bank passbook", means: "Cr there is Dr here: the bank writes its own side" },
];

const SAMPLE = [
  { date: "01-04-26", name: "Opening Balance", dr: "20,000.00", cr: "", balance: "20,000.00 Dr" },
  { date: "05-04-26", name: "From Salary", dr: "75,000.00", cr: "", balance: "95,000.00 Dr" },
  { date: "09-04-26", name: "To Electricity", dr: "", cr: "3,200.00", balance: "91,800.00 Dr" },
  { date: "15-04-26", name: "To HDFC FD", dr: "", cr: "50,000.00", balance: "41,800.00 Dr" },
];

function DrCr() {
  const wide = { display: { xs: "none", sm: "table-cell" } } as const;
  return (
    <Box sx={beside(2, 420)}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: "4px", p: "5px", borderRadius: "16px", bgcolor: tokens.soft }}>
        {SEEN.map(({ says, good, means }) => (
          <Box key={says} sx={{ ...trayLine, flex: "1 1 190px", minWidth: 0, px: 1.25, py: 0.75, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <Typography sx={{ ...figure, fontSize: 16, fontWeight: 700, lineHeight: 1.25, ...(good === undefined ? null : { color: balanceColor(good ? 1 : -1) }) }}>{says}</Typography>
            <Typography sx={{ ...words, fontSize: 13.5, lineHeight: 1.35 }}>{means}</Typography>
          </Box>
        ))}
      </Box>
      <Block colour={tone("bank-accounts")} aria-label="A sample book">
        <BlockHead name="SBI Savings" value={41800} dc="Dr" />
        <Box
          component="table"
          sx={{
            flex: 1,
            width: "100%",
            borderCollapse: "collapse",
            borderRadius: "11px",
            bgcolor: "#fff",
            color: tokens.ink,
            fontSize: { xs: 13, sm: 14 },
            "& th, & td": { px: { xs: 1, sm: 1.25 }, py: 0.75, textAlign: "left", whiteSpace: "nowrap" },
            "& th": { fontSize: 13, fontWeight: 600, color: "text.secondary" },
            "& tbody td": { borderTop: `1px solid ${tokens.line}` },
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
            {SAMPLE.map((row) => (
              <tr key={row.name}>
                <Box component="td" sx={{ ...wide, color: "text.secondary" }}>{row.date}</Box>
                <Box component="td" sx={{ fontWeight: 600 }}>{row.name}</Box>
                <Box component="td" className="num" sx={{ fontWeight: 600, color: balanceColor(1) }}>{row.dr}</Box>
                <Box component="td" className="num" sx={{ fontWeight: 600, color: balanceColor(-1) }}>{row.cr}</Box>
                <Box component="td" className="num" sx={wide}>{row.balance}</Box>
              </tr>
            ))}
          </tbody>
        </Box>
      </Block>
    </Box>
  );
}

/* ---------- the statements with their groups ---------- */

const STATEMENTS: { name: string; text: string; sides: { name: string; dc: "Dr" | "Cr"; of: DefaultGroup["side"][] }[] }[] = [
  {
    name: "Balance Sheet",
    text: "Liabilities on the left with Capital A/c on top, Assets on the right. What is over or short is shown, so both sides come to the same.",
    sides: [{ name: "Liabilities", dc: "Cr", of: ["Liability"] }, { name: "Assets", dc: "Dr", of: ["Asset"] }],
  },
  {
    name: "Capital A/c",
    text: "Drawings, expenses and losses on the left. Opening capital and incomes on the right. What is left is your capital, and goes to the Balance Sheet.",
    sides: [{ name: "Drawings and expenses", dc: "Dr", of: ["Expense", "Capital"] }, { name: "Incomes", dc: "Cr", of: ["Income"] }],
  },
];

function Statements() {
  return (
    <Stack gap={{ xs: 1.5, md: 2 }}>
      {STATEMENTS.map((statement) => (
        <Box key={statement.name}>
          <Typography component="h3" sx={{ ...heading, px: 0.5, fontSize: 19, lineHeight: 1.25 }}>{statement.name}</Typography>
          <Typography sx={{ ...words, px: 0.5, pb: 0.75, maxWidth: 860 }}>{statement.text}</Typography>
          <Box sx={{ display: "grid", gap: { xs: 1, md: "12px" }, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
            {statement.sides.map((side) => (
              <Box key={side.name} component="section" aria-label={side.name} sx={{ display: "flex", flexDirection: "column" }}>
                <Typography component="h4" sx={{ pl: 0.75, pb: 0.5, fontSize: 14, fontWeight: 600, lineHeight: 1.3, color: "text.secondary" }}>{side.name} <span className="drcr">{side.dc}</span></Typography>
                <Box sx={{ flex: 1, display: "flex", flexWrap: "wrap", gap: "4px" }}>
                  {DEFAULT_GROUPS.filter((group) => side.of.includes(group.side)).map((group) => (
                    <Box key={group.slug} style={inColour(tone(group.slug))} sx={{ flex: "1 1 200px", minWidth: 0, px: 1.25, py: 0.9, borderRadius: "14px", bgcolor: "var(--c)" }}>
                      <Typography component="h5" sx={{ fontSize: 14.5, fontWeight: 650, lineHeight: 1.3 }}>{group.name}</Typography>
                      <Typography sx={{ ...words, fontSize: 13.5, lineHeight: 1.35 }}>{group.description} Like {group.examples.join(", ")}.</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

/* ---------- the page ---------- */

const WITHOUT_KEYS = SECTIONS.filter((section) => section.id !== "shortcuts");

export default function DocsPage() {
  const sections = useHasKeyboard() ? SECTIONS : WITHOUT_KEYS;
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "#fff" }}>
      <Bar sections={sections} />
      <Box component="main" sx={{ ...pageRoom, pb: { xs: 3, md: 5 } }}>
        <Top sections={sections} />
        <Section id="tasks" title="Everyday tasks" text="Press one to see how it is done.">
          <Tasks />
        </Section>
        <Section id="rules" title="Accounts, ledgers and the golden rules" text="Every entry has one Dr and one Cr of the same amount, so the books always agree. The rule for the kind of account says which side is which.">
          <Rules />
        </Section>
        <Section id="drcr" title="Dr and Cr on the screen" text="Every balance says its side. Green is a book that has gained, red one that has gone down.">
          <DrCr />
        </Section>
        <Section id="groups" title="Statements and the groups in them" text={<>A new year starts with these heads. In an older year press <b>Add standard groups</b> on Groups. Rename, move or delete any of them; only Balance Sheet and Capital A/c are fixed.</>}>
          <Statements />
        </Section>
        <KeyboardOnly>
          <Section id="shortcuts" title="Keyboard shortcuts" text="Press ? anywhere in a company to see this list. Single keys like N or / do nothing while you type in a box.">
            <ShortcutBlocks />
          </Section>
        </KeyboardOnly>
      </Box>
    </Box>
  );
}
