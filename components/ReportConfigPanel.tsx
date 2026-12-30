"use client";

import type { ReportConfig } from "@/core/report-pdf/config";
import { Check, DescriptionOutlined, MenuBookOutlined, TuneOutlined } from "@mui/icons-material";
import { Autocomplete, Chip, TextField } from "@mui/material";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { ReactNode } from "react";

export type ReportPreset = "full" | "book" | "custom";

export type CustomReport = {
  statements: boolean;
  summaries: boolean;
  ledgers: boolean;
  accounts: boolean;
  /** The chosen books as one, a table for each book, and every entry. All off: only closing balances. */
  combined: boolean;
  /** Every entry under its head in the combined summary. */
  nested: boolean;
  separate: boolean;
  entries: boolean;
  /** What "This book" shows. */
  thisBook: "entries" | "summary";
  /** When set, only these books are printed. */
  onlyBooks: string[];
  /** Contents page with page numbers. */
  index: boolean;
  /** What came and went in every month, head by head. */
  months: boolean;
  /** Account to account entries, after the accounts and before the ledgers. */
  transfers: boolean;
};

export const DEFAULT_CUSTOM: CustomReport = {
  statements: true,
  summaries: false,
  ledgers: true,
  accounts: true,
  combined: true,
  nested: true,
  separate: true,
  entries: false,
  thisBook: "entries",
  onlyBooks: [],
  index: true,
  months: true,
  transfers: true,
};

type BookOption = { id: string; name: string; kind: "Account" | "Ledger" };

function customBooks(custom: CustomReport, books: BookOption[]) {
  return custom.onlyBooks.length
    ? books.filter((b) => custom.onlyBooks.includes(b.id))
    : books.filter((b) => (b.kind === "Ledger" ? custom.ledgers : custom.accounts));
}

/** Combining needs two accounts or two ledgers. */
const canCombine = (chosen: BookOption[]) =>
  (["Account", "Ledger"] as const).some((kind) => chosen.filter((b) => b.kind === kind).length > 1);

export function buildConfig(
  preset: ReportPreset,
  custom: CustomReport,
  books: BookOption[],
  currentBook: BookOption | null
): ReportConfig {
  if (preset === "book" && currentBook) {
    return {
      title: `${currentBook.kind} ${custom.thisBook === "summary" ? "summary" : "statement"}`,
      statements: false,
      summaries: false,
      bookIds: [currentBook.id],
      ...(custom.thisBook === "summary"
        ? { entries: false }
        : { entries: true }),
      bookSummary: { separate: true, combined: false },
    };
  }
  if (preset === "custom") {
    const chosen = customBooks(custom, books);
    const combined = custom.combined && canCombine(chosen);
    const anySummary = chosen.length > 0 && (combined || custom.separate);
    return {
      title: anySummary && !custom.entries && !custom.statements && !custom.summaries ? "Summary" : "Custom report",
      statements: custom.statements,
      summaries: custom.summaries,
      entries: custom.entries,
      ...(anySummary ? { bookSummary: { separate: custom.separate, combined, nested: combined && custom.nested } } : {}),
      bookIds: chosen.map((b) => b.id),
      index: custom.index,
      months: custom.months,
      transfers: custom.transfers && chosen.some((b) => b.kind === "Account"),
    };
  }
  return { title: "Annual report", statements: true, summaries: true, entries: true, bookIds: books.map((b) => b.id), index: custom.index, months: custom.months, transfers: custom.transfers };
}

/** Over a row of choices. */
export const title = { fontSize: 13, fontWeight: 650, color: "text.secondary", mb: 0.75 } as const;
/** Two beside each other on a phone, else three; what is left in the last line fills it. */
const grid = { display: "flex", flexWrap: "wrap", gap: "4px", "& > *": { flex: { xs: "1 1 calc(50% - 4px)", sm: "1 1 calc(33.3% - 4px)" }, minWidth: 0 } } as const;

/** Something to choose; what is chosen has a ground and a filled mark, not a colour alone. */
function Tile({ role, label, hint, on, onPress, disabled, icon }: { role: "switch" | "radio"; label: string; hint: string; on: boolean; onPress: () => void; disabled?: boolean; icon?: ReactNode }) {
  return (
    <ButtonBase
      role={role}
      aria-checked={on}
      disabled={disabled}
      onClick={onPress}
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) 19px",
        columnGap: "8px",
        alignContent: "start",
        textAlign: "left",
        p: "8px 10px 9px 12px",
        borderRadius: "14px",
        bgcolor: on ? tokens.softOver : tokens.soft,
        opacity: disabled ? 0.45 : 1,
        transition: "background-color .15s",
        "@media (hover: hover)": { "&:hover": { bgcolor: tokens.softOver } },
      }}
    >
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0, "& svg": { fontSize: 17, color: tokens.inkSoft } }}>
        {icon}
        <Typography sx={{ fontWeight: 650, fontSize: 14, lineHeight: 1.3 }}>{label}</Typography>
      </Stack>
      <Box aria-hidden sx={{ width: 19, height: 19, borderRadius: role === "radio" ? "50%" : "6px", display: "grid", placeItems: "center", color: "#fff", ...(on ? { bgcolor: tokens.earth } : { bgcolor: "#fff", boxShadow: `inset 0 0 0 1.5px ${tokens.faint}` }), "& svg": { fontSize: 14 } }}>
        {on ? <Check /> : null}
      </Box>
      <Typography sx={{ gridColumn: "1 / -1", fontSize: 12.5, lineHeight: 1.35, color: "text.secondary", mt: "2px" }}>{hint}</Typography>
    </ButtonBase>
  );
}

export function ReportConfigPanel({
  preset,
  setPreset,
  custom,
  setCustom,
  books,
  currentBook,
}: {
  preset: ReportPreset;
  setPreset: (p: ReportPreset) => void;
  custom: CustomReport;
  setCustom: (c: CustomReport) => void;
  books: BookOption[];
  currentBook: BookOption | null;
}) {
  const set = (patch: Partial<CustomReport>) => setCustom({ ...custom, ...patch });
  const combinable = canCombine(customBooks(custom, books));
  const picked = books.filter((b) => custom.onlyBooks.includes(b.id));
  const only = custom.onlyBooks.length > 0;
  const presetTile = (value: ReportPreset, label: string, hint: string, icon: ReactNode) => (
    <Tile role="radio" label={label} hint={hint} icon={icon} on={preset === value} onPress={() => setPreset(value)} />
  );
  const tile = (key: "statements" | "summaries" | "accounts" | "ledgers" | "combined" | "nested" | "separate" | "entries" | "index" | "months" | "transfers", label: string, hint: string, off = false) => (
    <Tile role="switch" label={label} hint={hint} on={custom[key] && !off} disabled={off} onPress={() => set({ [key]: !custom[key] })} />
  );

  return (
    <Box>
      <Typography sx={title}>What to print</Typography>
      <Box role="radiogroup" aria-label="What to print" sx={grid}>
        {presetTile("full", "Full report", "Statements, summaries, every book with its entries", <DescriptionOutlined />)}
        {currentBook ? presetTile("book", "This book", currentBook.name, <MenuBookOutlined />) : null}
        {presetTile("custom", "Custom", "Choose the parts and the books", <TuneOutlined />)}
      </Box>

      <Typography sx={{ ...title, mt: 1.75 }}>With</Typography>
      {preset === "book" ? (
        <Box role="radiogroup" aria-label="With" sx={grid}>
          <Tile role="radio" label="Every entry" hint="After its summary" on={custom.thisBook === "entries"} onPress={() => set({ thisBook: "entries" })} />
          <Tile role="radio" label="Only the summary" hint="A Cr and Dr table of its heads" on={custom.thisBook === "summary"} onPress={() => set({ thisBook: "summary" })} />
        </Box>
      ) : (
        <Box sx={grid}>
          {preset === "custom" ? (
            <>
              {tile("statements", "Statements", "Balance Sheet and Capital A/c")}
              {tile("summaries", "Group summaries", "For groups shown as one total line")}
              {/* What is on here when only some books are chosen: they decide. */}
              <Tile role="switch" label="Accounts" hint="Cash, bank and asset books" on={custom.accounts && !only} disabled={only} onPress={() => set({ accounts: !custom.accounts })} />
              <Tile role="switch" label="Ledgers" hint="Income, expense and capital books" on={custom.ledgers && !only} disabled={only} onPress={() => set({ ledgers: !custom.ledgers })} />
              {tile("combined", "Combined summary", combinable ? "All accounts as one, all ledgers as one" : "Needs two accounts or two ledgers", !combinable)}
              {tile("nested", "With its entries", "In the combined summary, under each head", !custom.combined || !combinable)}
              {tile("separate", "Separate summaries", "A Cr and Dr table for each book")}
              {tile("entries", "Every entry", custom.entries || custom.separate || (custom.combined && combinable) ? "Full statement of each book" : "All three off: only closing balances")}
            </>
          ) : null}
          {tile("index", "Index page", "Contents with page numbers (PDF)")}
          {tile("months", "Month by month", "Money in and out, head by head (PDF)")}
          {tile("transfers", "Account to account", only && preset === "custom" ? "Money moved to or from these accounts" : "Money moved between your accounts")}
        </Box>
      )}

      {preset === "custom" ? (
        <Autocomplete
          multiple
          size="small"
          options={books}
          groupBy={(b) => b.kind + "s"}
          getOptionLabel={(b) => b.name}
          value={picked}
          onChange={(_, value) => set({ onlyBooks: value.map((b) => b.id) })}
          renderTags={(value, getTagProps) => value.map((b, index) => <Chip {...getTagProps({ index })} key={b.id} size="small" label={b.name} />)}
          renderInput={(params) => <TextField {...params} placeholder={picked.length ? "" : "Only these books (optional)"} />}
          sx={{ mt: 1.25 }}
        />
      ) : null}
    </Box>
  );
}
