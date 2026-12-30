"use client";

import { Amount, Box, Kbd, Stack, Typography } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { type Colour, bookColour, initials } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { figure } from "@/core/theme/theme";
import { Add } from "@mui/icons-material";
import { Autocomplete, Button, TextField } from "@mui/material";
import React, { useRef, useState } from "react";
import { balanceColor, drCr, kindOfRecord } from "../../utils/drcr";
import { searchBooks } from "../bookSearch";
import type { BookKind } from "./NewBook";
import type { EntryBook } from "./useEntryForm";

/** On a coloured ground: lighter than it, and white while one types. */
const onColour = (ground: string) => ({
  "&&& .MuiOutlinedInput-root": { bgcolor: ground, color: "inherit", "&:hover:not(.Mui-focused)": { bgcolor: "rgba(255,255,255,.8)" }, "&.Mui-focused": { bgcolor: "#fff" } },
});
const looks = {
  /** In a list of lines. On a phone the name needs the room more than the arrow does. */
  bare: { ...onColour("transparent"), "&&& .MuiOutlinedInput-root.MuiInputBase-root": { pr: { xs: 0.5, sm: 4 } }, "& .MuiAutocomplete-endAdornment": { display: { xs: "none", sm: "flex" } } },
  /** The name of the book on a tile. */
  tile: {
    ...onColour("rgba(255,255,255,.55)"),
    mx: "-8px",
    mt: "3px",
    "&&& .MuiOutlinedInput-root.MuiInputBase-root": { py: 0, pl: "8px", pr: "26px", borderRadius: "10px", "& > .MuiAutocomplete-input": { minWidth: 0, p: "5px 0", fontSize: 16.5, fontWeight: 650, lineHeight: 1.2, "&::placeholder": { fontWeight: 500, opacity: 0.7 } } },
    "&&& .MuiAutocomplete-endAdornment": { right: "2px" },
    "& .MuiAutocomplete-clearIndicator": { display: "none" },
  },
} as const;

/** A book in the list that opens: its mark in the colour of its group, its name, and what it stands at. */
function Line({ item, book, colour }: { item: React.HTMLAttributes<HTMLLIElement>; book: EntryBook; colour: Colour }) {
  const { name, balance, recordType } = book;
  return (
    <Box component="li" {...item} style={inColour(colour)} sx={{ gap: 1.25 }}>
      <Box component="span" aria-hidden sx={{ width: 28, height: 28, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "9px", bgcolor: "var(--c)", color: "var(--on)", fontSize: 12, fontWeight: 700, fontStretch: "85%" }}>
        {initials(name)}
      </Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", lineHeight: 1.25 }}>{name}</Box>
      {balance === undefined ? null : (
        <Box component="span" sx={{ ...figure, flexShrink: 0, fontSize: 13.5, color: balance ? balanceColor(balance) : "text.secondary" }}>
          <Amount value={balance} dc={balance ? drCr(balance, kindOfRecord(recordType)) : undefined} />
        </Box>
      )}
    </Box>
  );
}

/** A box to type a book's name in, for a keyboard: accounts first, then ledgers; while one types, the best name first. */
export function BookPicker({
  label,
  options,
  value,
  onChange,
  onMake,
  inputRef,
  size,
  bare,
  tile,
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
  /** On the tile of an entry. */
  tile?: boolean;
}) {
  const colours = useGroupColours();
  const [text, setText] = useState("");
  const shelfOf = useRef<(book: EntryBook) => string>(() => "");
  /** The line of the list that Enter takes. */
  const lit = useRef<EntryBook | null>(null);
  const typed = text.trim();
  const plain = bare || tile;
  return (
    <Autocomplete
      options={options}
      value={value}
      // With nothing typed Enter goes on to the next box: it must not take the first book there is.
      autoHighlight={!!typed && typed !== value?.name}
      onHighlightChange={(_, book) => (lit.current = book)}
      openOnFocus
      onInputChange={(_, next) => setText(next)}
      onKeyDown={(event: React.KeyboardEvent & { defaultMuiPrevented?: boolean }) => {
        // So it does when this book is chosen already.
        if (event.key === "Enter" && value && lit.current?.id === value.id) event.defaultMuiPrevented = true;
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
      // Called before `groupBy`, each time the list is made. While one searches the best name is lit, not the book
      // chosen now: as a copy it is a line like any other.
      filterOptions={(books, { inputValue }) => {
        const search = searchBooks(value && inputValue.trim() ? books.map((book) => (book.id === value.id ? { ...book } : book)) : books, inputValue);
        shelfOf.current = search.shelfOf;
        return search.found;
      }}
      groupBy={(book) => shelfOf.current(book)}
      getOptionLabel={(option) => option.name}
      renderOption={({ key: _key, ...item }: React.HTMLAttributes<HTMLLIElement> & { key?: React.Key }, option) => (
        <Line key={option.id} item={item} book={option} colour={bookColour(option, colours)} />
      )}
      // Wider than a tile: a name and a balance stand beside each other in it.
      slotProps={plain ? { popper: { placement: "bottom-start", style: { width: "min(360px, calc(100vw - 32px))" } } } : undefined}
      sx={tile ? looks.tile : bare ? looks.bare : undefined}
      onChange={(_, book, reason) => onChange(book, reason === "selectOption")}
      renderInput={(params) =>
        plain ? (
          <TextField
            {...params}
            placeholder={tile ? "Pick a book" : label}
            size="small"
            inputRef={inputRef}
            inputProps={{ ...params.inputProps, "aria-label": label }}
          />
        ) : (
          <TextField {...params} size={size} label={label} inputRef={inputRef} />
        )
      }
    />
  );
}
