"use client";

import type { ReportConfig } from "@/core/report-pdf/ReportPDF";
import {
  DescriptionOutlined,
  MenuBookOutlined,
  TuneOutlined,
} from "@mui/icons-material";
import { Autocomplete, Chip, Switch, TextField, useMediaQuery } from "@mui/material";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";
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
      transfers: custom.transfers && chosen.some((b) => b.kind === "Account"),
    };
  }
  return { title: "Annual report", statements: true, summaries: true, entries: true, bookIds: books.map((b) => b.id), index: custom.index, transfers: custom.transfers };
}

/** Switches two by two, so the window fits the screen; one below the other on phones. */
const panel = {
  border: "1px solid #E6E2DA",
  borderRadius: 3,
  px: 1.75,
  py: 0.5,
  display: "grid",
  columnGap: 4,
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
} as const;

function PresetCard({
  active,
  icon,
  title,
  text,
  onClick,
  disabled,
}: {
  active: boolean;
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      sx={{
        flex: 1,
        display: "block",
        textAlign: "left",
        px: 1.5,
        py: 1.1,
        borderRadius: 3,
        border: "1.5px solid",
        borderColor: active ? "#5C5245" : "#E6E2DA",
        bgcolor: active ? "#FAF9F7" : "#fff",
        opacity: disabled ? 0.45 : 1,
        transition: "border-color .15s",
        "&:hover": { borderColor: active ? "#5C5245" : "#A69D8F" },
      }}
    >
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ "& svg": { fontSize: 18 } }}>
        {icon}
        <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{title}</Typography>
      </Stack>
      <Typography sx={{ fontSize: 12, color: "text.secondary", lineHeight: 1.4, mt: 0.25 }}>{text}</Typography>
    </ButtonBase>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <Box sx={{ py: 0.75 }} role="group" aria-label={label}>
      <Typography sx={{ fontSize: 14, fontWeight: 600, mb: 0.75 }}>{label}</Typography>
      <Stack direction="row" gap={0.75} flexWrap="wrap">
        {options.map((option) => (
          <Chip
            key={option.value}
            size="small"
            clickable
            label={option.label}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            color={option.value === value ? "primary" : "default"}
            variant={option.value === value ? "filled" : "outlined"}
            sx={{ fontWeight: 700 }}
          />
        ))}
      </Stack>
    </Box>
  );
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    // A label: a press anywhere on the line switches it.
    <Stack component="label" direction="row" alignItems="center" spacing={1} sx={{ py: 0.75, opacity: disabled ? 0.45 : 1, cursor: disabled ? "default" : "pointer" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{label}</Typography>
        <Typography sx={{ fontSize: { xs: 12.5, sm: 12 }, color: "text.secondary" }}>{hint}</Typography>
      </Box>
      <Switch size="small" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </Stack>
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
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const set = (patch: Partial<CustomReport>) => setCustom({ ...custom, ...patch });
  const combinable = canCombine(customBooks(custom, books));
  const picked = books.filter((b) => custom.onlyBooks.includes(b.id));

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <PresetCard active={preset === "full"} onClick={() => setPreset("full")} icon={<DescriptionOutlined />} title="Full report" text="Statements, summaries and every book with entries." />
        {currentBook || !phone ? (
          <PresetCard
            active={preset === "book"}
            onClick={() => setPreset("book")}
            disabled={!currentBook}
            icon={<MenuBookOutlined />}
            title="This book"
            text={currentBook ? currentBook.name : "Open a book to print it alone."}
          />
        ) : null}
        <PresetCard active={preset === "custom"} onClick={() => setPreset("custom")} icon={<TuneOutlined />} title="Custom" text="Choose sections and books." />
      </Stack>

      {preset === "book" && currentBook ? (
        <Box sx={{ mt: 2, border: "1px solid #E6E2DA", borderRadius: 3, px: 1.75, py: 0.75 }}>
          <Choice
            label="Show"
            value={custom.thisBook}
            onChange={(thisBook) => set({ thisBook })}
            options={[
              { value: "entries", label: "Summary + every entry" },
              { value: "summary", label: "Only summary" },
            ]}
          />
        </Box>
      ) : null}

      {preset === "custom" ? (
        <Box sx={{ ...panel, mt: 1.5 }}>
          <Toggle label="Statements" hint="Balance Sheet and Capital A/c" checked={custom.statements} onChange={(v) => set({ statements: v })} />
          <Toggle label="Group summaries" hint="Own statement for groups shown as one total line" checked={custom.summaries} onChange={(v) => set({ summaries: v })} />
          <Toggle label="Ledgers" hint="Income, expense and capital books" checked={custom.ledgers} disabled={custom.onlyBooks.length > 0} onChange={(v) => set({ ledgers: v })} />
          <Toggle label="Accounts" hint="Cash, bank and asset books" checked={custom.accounts} disabled={custom.onlyBooks.length > 0} onChange={(v) => set({ accounts: v })} />
          <Toggle
            label="Combined summary"
            hint={combinable ? "Chosen accounts as one book, chosen ledgers as one book" : "Choose at least two accounts or two ledgers"}
            checked={custom.combined && combinable}
            disabled={!combinable}
            onChange={(v) => set({ combined: v })}
          />
          <Toggle
            label="Entries under each head"
            hint="In the combined summary: date, which book, amount"
            checked={custom.nested && custom.combined && combinable}
            disabled={!custom.combined || !combinable}
            onChange={(v) => set({ nested: v })}
          />
          <Toggle label="Separate summaries" hint="One Dr / Cr table for each book, all together" checked={custom.separate} onChange={(v) => set({ separate: v })} />
          <Toggle
            label="Every entry"
            hint={
              custom.entries || custom.separate || (custom.combined && combinable)
                ? "Full statement of each book, after the summaries"
                : "All three off: only a list of closing balances"
            }
            checked={custom.entries}
            onChange={(v) => set({ entries: v })}
          />
          <Autocomplete
            multiple
            size="small"
            options={books}
            groupBy={(b) => b.kind + "s"}
            getOptionLabel={(b) => b.name}
            value={picked}
            onChange={(_, value) => set({ onlyBooks: value.map((b) => b.id) })}
            renderTags={(value, getTagProps) =>
              value.map((b, index) => <Chip {...getTagProps({ index })} key={b.id} size="small" label={b.name} />)
            }
            renderInput={(params) => <TextField {...params} placeholder={picked.length ? "" : "Only these books (optional)"} />}
            sx={{ my: 1, gridColumn: "1 / -1" }}
          />
        </Box>
      ) : null}

      {preset !== "book" ? (
        <Box sx={{ ...panel, mt: 1 }}>
          <Toggle label="Index page" hint="List of contents with page numbers (PDF)" checked={custom.index} onChange={(v) => set({ index: v })} />
          <Toggle
            label="Account to account entries"
            hint={
              preset === "custom" && custom.onlyBooks.length
                ? "Money moved to or from the chosen accounts, with Dr, Cr and net balance"
                : "Money moved between your accounts, with Dr, Cr and net balance"
            }
            checked={custom.transfers}
            onChange={(v) => set({ transfers: v })}
          />
        </Box>
      ) : null}
    </Box>
  );
}
