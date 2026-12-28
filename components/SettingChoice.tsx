"use client";

import { Switch } from "@mui/material";
import { Stack, Typography } from "@/components/ui";
import { trayLine } from "@/core/theme/theme";
import { ReactNode } from "react";

/** One line of a settings window: what it is, what it does, and what sets it. */
export function SettingRow({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.5} sx={{ ...trayLine, px: 1.5, py: 1.25 }}>
      <Stack sx={{ flex: 1, minWidth: 0 }} gap={0.25}>
        <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{title}</Typography>
        <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>{text}</Typography>
      </Stack>
      {children}
    </Stack>
  );
}

/** The same with a switch, after what else belongs to it. */
export function SettingChoice({ title, text, checked, disabled, onChange, children }: { title: string; text: string; checked: boolean; disabled: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
  return (
    <SettingRow title={title} text={text}>
      {children}
      <Switch checked={checked} disabled={disabled} onChange={(_, on) => onChange(on)} inputProps={{ "aria-label": title }} />
    </SettingRow>
  );
}
