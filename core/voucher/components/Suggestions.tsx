"use client";

import { ButtonBase, Stack } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { tokens } from "@/core/theme/theme";
import type { EntryForm } from "./useEntryForm";

/**
 * One tap instead of a search or typing: the books that usually go with this
 * one, and once that is picked, the narrations used with it before. The row
 * slides sideways, and stays: another one can be picked in place of the first.
 */
export function Suggestions({ form, wrap }: { form: EntryForm; /** In as many lines as they need, for a mouse. */ wrap?: boolean }) {
  const colours = useGroupColours();
  const { book, linked, lines, usual, pastNotes } = form;
  const notes = linked && !lines && pastNotes.length > 0;
  const items = notes
    ? pastNotes.slice(0, 6).map((text) => ({ id: text, text, on: text === form.particular.trim(), colour: undefined, pick: () => form.setParticular(text) }))
    : lines ? [] : usual.map((row) => ({ id: row.id, text: row.name, on: row.id === linked?.id, colour: bookColour(row, colours), pick: () => form.setLinked(row) }));
  if (!items.length) return null;
  return (
    <Stack
      direction="row"
      role="group"
      aria-label={notes ? "Narrations used before" : `Often used with ${book?.name}`}
      gap="5px"
      flexWrap={wrap ? "wrap" : undefined}
      sx={wrap ? undefined : { mx: "-14px", px: "14px", overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
    >
      {items.map(({ id, text, on, colour, pick }) => (
        <ButtonBase
          key={id}
          aria-pressed={on}
          onClick={pick}
          style={inColour(colour)}
          sx={{
            display: "block",
            flexShrink: 0,
            maxWidth: 230,
            height: { xs: 36, sm: 32 },
            px: 1.5,
            borderRadius: "11px",
            bgcolor: "var(--c)",
            color: tokens.ink,
            fontSize: 14,
            fontWeight: 600,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            boxShadow: on ? `inset 0 0 0 1.5px ${tokens.inkSoft}` : undefined,
            "&:active": { opacity: 1, transform: "scale(.97)" },
          }}
        >
          {text}
        </ButtonBase>
      ))}
    </Stack>
  );
}
