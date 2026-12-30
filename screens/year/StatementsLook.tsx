"use client";

import { usePhoneLayout } from "@/components/LongList";
import { ButtonBase, IconButton, Stack, Tip } from "@/components/ui";
import { type StatementsLook, readStatementsLook, saveStatementsLook } from "@/core/report/statementsLook";
import { tokens } from "@/core/theme/tokens";
import { GridViewOutlined, TableRowsOutlined } from "@mui/icons-material";
import { useState } from "react";

export function useStatementsLook() {
  const [look, setLook] = useState(readStatementsLook);
  const choose = (next: StatementsLook) => {
    setLook(next);
    saveStatementsLook(next);
  };
  return [look, choose] as const;
}

/** On a phone one button for the other look, on a wide screen both with their names. */
export function LookChoice({ look, onLook }: { look: StatementsLook; onLook: (look: StatementsLook) => void }) {
  const phone = usePhoneLayout();
  if (phone) {
    const other = look === "table" ? "cards" : "table";
    return (
      <Tip title={`Show as ${other}`}>
        <IconButton aria-label={`Show as ${other}`} onClick={() => onLook(other)} sx={{ flexShrink: 0, width: 38, height: 38, "&, &:hover": { bgcolor: tokens.soft } }}>
          {other === "cards" ? <GridViewOutlined sx={{ fontSize: 19 }} /> : <TableRowsOutlined sx={{ fontSize: 19 }} />}
        </IconButton>
      </Tip>
    );
  }
  return (
    <Stack direction="row" role="group" aria-label="Show the statements as" sx={{ flexShrink: 0, p: "3px", gap: "2px", borderRadius: "13px", bgcolor: tokens.soft }}>
      {([["table", "Table", <TableRowsOutlined key="icon" />], ["cards", "Cards", <GridViewOutlined key="icon" />]] as const).map(([key, label, icon]) => {
        const chosen = key === look;
        return (
          <ButtonBase
            key={key}
            aria-pressed={chosen}
            onClick={() => onLook(key)}
            sx={{ px: 1.25, height: 32, gap: 0.75, borderRadius: "10px", fontSize: 13, fontWeight: 600, color: chosen ? "text.primary" : "text.secondary", bgcolor: chosen ? "#fff" : "transparent", boxShadow: chosen ? "0 1px 3px rgba(44,40,36,.16)" : "none", transition: "background-color .15s", "& svg": { fontSize: 16 }, "&:hover": { color: "text.primary", bgcolor: chosen ? "#fff" : tokens.softOver }, "&:focus-visible": { outlineOffset: -2 } }}
          >
            {icon}
            {label}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}
