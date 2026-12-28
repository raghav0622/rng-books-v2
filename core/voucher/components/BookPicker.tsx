"use client";

import { Box, Kbd, Stack, Typography } from "@/components/ui";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { Add } from "@mui/icons-material";
import { Autocomplete, Button, TextField } from "@mui/material";
import React, { useState } from "react";
import type { BookKind } from "./NewBook";
import type { EntryBook } from "./useEntryForm";

/** A box to type a book's name in, for a keyboard: accounts first, then ledgers. */
export function BookPicker({
  label,
  options,
  value,
  onChange,
  onMake,
  inputRef,
  size,
  bare,
}: {
  label: string;
  options: EntryBook[];
  value: EntryBook | null;
  onChange: (book: EntryBook | null, picked: boolean) => void;
  /** Makes the book that was typed and is not there. */
  onMake?: (kind: BookKind, name: string) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  size?: "small";
  /** Without a box of its own, in a list of lines. */
  bare?: boolean;
}) {
  const [text, setText] = useState("");
  const typed = text.trim();
  return (
    <Autocomplete
      options={options}
      value={value}
      autoHighlight
      openOnFocus
      onInputChange={(_, next) => setText(next)}
      onKeyDown={(event) => {
        // As in Tally: Alt + C makes a ledger from where it is missing.
        if (!onMake || !event.altKey || event.code !== "KeyC") return;
        event.preventDefault();
        onMake("ledger", value?.name === typed ? "" : typed);
      }}
      noOptionsText={
        <Box>
          <Typography sx={{ fontSize: 14, overflowWrap: "anywhere" }}>
            {typed ? `No book called “${typed}”.` : "No books yet."}
          </Typography>
          {onMake ? (
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
              <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => onMake("ledger", typed)}>
                New ledger
              </Button>
              <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => onMake("account", typed)}>
                New account
              </Button>
              <KeyboardOnly>
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                  <Kbd>Alt + C</Kbd> new ledger
                </Typography>
              </KeyboardOnly>
            </Stack>
          ) : null}
        </Box>
      }
      groupBy={(option) => (option.recordType === "account-book" ? "Accounts" : "Ledgers")}
      getOptionLabel={(option) => option.name}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      // On a phone the name in a line needs the room more than the arrow does.
      sx={bare ? { "&&& .MuiOutlinedInput-root": { pr: { xs: 0.5, sm: 5 } }, "& .MuiAutocomplete-endAdornment": { display: { xs: "none", sm: "flex" } } } : undefined}
      onChange={(_, book, reason) => onChange(book, reason === "selectOption")}
      renderInput={(params) =>
        bare ? (
          <TextField
            {...params}
            placeholder={label}
            size="small"
            inputRef={inputRef}
            inputProps={{ ...params.inputProps, "aria-label": label }}
            sx={{ "& .MuiOutlinedInput-notchedOutline": { border: 0 } }}
          />
        ) : (
          <TextField {...params} size={size} label={label} inputRef={inputRef} />
        )
      }
    />
  );
}
