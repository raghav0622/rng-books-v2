"use client";

import { useCapitalVoucherAPI, useFYWatch } from "@/core";
import { currency, fireDate } from "@/schema-utils";
import { Edit } from "@mui/icons-material";
import {
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useState } from "react";

export function CapitalOpeningEditor() {
  const fy = useFYWatch();
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down("sm"));
  const { upsertCapitalOpen } = useCapitalVoucherAPI();
  const current = fy.capitalBackForward ?? 0;
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) {
      return;
    }

    const next = Number(draft);
    if (draft.trim() === "" || !Number.isFinite(next)) {
      setDraft(null);
      return;
    }

    if (next !== current) {
      upsertCapitalOpen(next, fireDate(fy.fyStart));
    }
    setDraft(null);
  };

  const amountColor = current >= 0 ? "success.main" : "error.main";

  return (
    <Paper
      variant="outlined"
      sx={{
        px: { xs: 1.5, sm: 2 },
        py: { xs: 1.5, sm: 1.75 },
        borderRadius: { xs: 2, sm: 2 },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={{ xs: 1.5, sm: 2 }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
      >
        <Stack spacing={0.25} sx={{ minWidth: 0, flex: 1 }}>
          <Typography fontWeight={700} variant={compact ? "subtitle1" : "body1"}>
            Opening capital
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              display: { xs: "none", sm: "block" },
            }}
          >
            Opening capital is stored as a transaction for {fy.name}.
            {fy.locked
              ? " This year is locked."
              : " Use Save to keep the change."}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: { xs: "block", sm: "none" } }}
          >
            {fy.locked
              ? `${fy.name} · locked`
              : `${fy.name} · saved as a transaction`}
          </Typography>
        </Stack>
        {fy.locked ? (
          <Typography
            fontWeight={700}
            color={amountColor}
            sx={{
              alignSelf: { xs: "flex-end", sm: "center" },
              fontSize: { xs: "1.1rem", sm: "1rem" },
              whiteSpace: "nowrap",
            }}
          >
            {currency(current)}
          </Typography>
        ) : draft === null ? (
          <Button
            variant="outlined"
            endIcon={<Edit />}
            onClick={() => setDraft(String(current))}
            fullWidth={compact}
            sx={{
              color: amountColor,
              borderColor: "divider",
              justifyContent: { xs: "space-between", sm: "center" },
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            {currency(current)}
          </Button>
        ) : (
          <TextField
            autoFocus
            size="small"
            type="number"
            label="Opening capital"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                (event.target as HTMLInputElement).blur();
              }
              if (event.key === "Escape") {
                setDraft(null);
              }
            }}
            inputProps={{ step: "0.01" }}
            fullWidth={compact}
            sx={{
              width: { xs: "100%", sm: 200 },
              minWidth: { sm: 160 },
              flexShrink: 0,
            }}
          />
        )}
      </Stack>
    </Paper>
  );
}
