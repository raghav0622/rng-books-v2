"use client";

import type { ReportConfig } from "@/core/report-pdf/ReportPDF";
import {
  DescriptionOutlined,
  MenuBookOutlined,
  TuneOutlined,
} from "@mui/icons-material";
import {
  Autocomplete,
  Box,
  ButtonBase,
  Chip,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { ReactNode } from "react";

export type ReportPreset = "full" | "book" | "custom";

export type CustomReport = {
  statements: boolean;
  summaries: boolean;
  ledgers: boolean;
  accounts: boolean;
  entries: boolean;
  /** When set, only these books are printed. */
  onlyBooks: string[];
};

export const DEFAULT_CUSTOM: CustomReport = {
  statements: true,
  summaries: false,
  ledgers: true,
  accounts: true,
  entries: false,
  onlyBooks: [],
};

type BookOption = { id: string; name: string; kind: "Account" | "Ledger" };

export function buildConfig(
  preset: ReportPreset,
  custom: CustomReport,
  books: BookOption[],
  currentBook: BookOption | null
): ReportConfig {
  if (preset === "book" && currentBook) {
    return { title: `${currentBook.kind} statement`, statements: false, summaries: false, entries: true, bookIds: [currentBook.id] };
  }
  if (preset === "custom") {
    const bookIds = custom.onlyBooks.length
      ? custom.onlyBooks
      : books
          .filter((b) => (b.kind === "Ledger" ? custom.ledgers : custom.accounts))
          .map((b) => b.id);
    return {
      title: "Custom report",
      statements: custom.statements,
      summaries: custom.summaries,
      entries: custom.entries,
      bookIds,
    };
  }
  return { title: "Annual report", statements: true, summaries: true, entries: true, bookIds: books.map((b) => b.id) };
}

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
        p: 1.5,
        borderRadius: 3,
        border: "1.5px solid",
        borderColor: active ? "#52525B" : "#E4E4E7",
        bgcolor: active ? "#FAFAFA" : "#fff",
        opacity: disabled ? 0.45 : 1,
        transition: "border-color .15s",
        "&:hover": { borderColor: active ? "#52525B" : "#A1A1AA" },
      }}
    >
      <Box sx={{ "& svg": { fontSize: 20 }, mb: 0.75, color: active ? "text.primary" : "text.secondary" }}>{icon}</Box>
      <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{title}</Typography>
      <Typography sx={{ fontSize: 12, color: "text.secondary", lineHeight: 1.4, mt: 0.25 }}>{text}</Typography>
    </ButtonBase>
  );
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ py: 0.75, opacity: disabled ? 0.45 : 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{label}</Typography>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{hint}</Typography>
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
  const set = (patch: Partial<CustomReport>) => setCustom({ ...custom, ...patch });
  const picked = books.filter((b) => custom.onlyBooks.includes(b.id));

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <PresetCard active={preset === "full"} onClick={() => setPreset("full")} icon={<DescriptionOutlined />} title="Full report" text="Statements, summaries and every book with entries." />
        <PresetCard
          active={preset === "book"}
          onClick={() => setPreset("book")}
          disabled={!currentBook}
          icon={<MenuBookOutlined />}
          title="This book"
          text={currentBook ? currentBook.name : "Open a book to print it alone."}
        />
        <PresetCard active={preset === "custom"} onClick={() => setPreset("custom")} icon={<TuneOutlined />} title="Custom" text="Choose sections and books." />
      </Stack>

      {preset === "custom" ? (
        <Box sx={{ mt: 2, border: "1px solid #E4E4E7", borderRadius: 3, px: 1.75, py: 0.75 }}>
          <Toggle label="Statements" hint="Balance Sheet and Capital A/c" checked={custom.statements} onChange={(v) => set({ statements: v })} />
          <Toggle label="Group summaries" hint="Own statement for groups shown as one total line" checked={custom.summaries} onChange={(v) => set({ summaries: v })} />
          <Toggle label="Ledgers" hint="Income, expense and capital books" checked={custom.ledgers} disabled={custom.onlyBooks.length > 0} onChange={(v) => set({ ledgers: v })} />
          <Toggle label="Accounts" hint="Cash, bank and asset books" checked={custom.accounts} disabled={custom.onlyBooks.length > 0} onChange={(v) => set({ accounts: v })} />
          <Toggle label="Every entry" hint={custom.entries ? "Full statement of each book" : "Only a list of closing balances (faster)"} checked={custom.entries} onChange={(v) => set({ entries: v })} />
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
            sx={{ my: 1 }}
          />
        </Box>
      ) : null}
    </Box>
  );
}
