"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { Monogram } from "@/components/Monogram";
import { barHeight, figure, tokens, tray, trayLine, typeBox } from "@/core/theme/theme";
import { KeyboardReturn, Search } from "@mui/icons-material";
import { InputBase } from "@mui/material";
import { Box, ButtonBase, CloseButton, Dialog, Kbd, Stack, Typography } from "@/components/ui";
import { useRouter } from "@/core/navigation/useRouter";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

export type SearchItem = {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  /** Extra words that should match but are not shown. */
  keywords?: string;
  right?: ReactNode;
  rightColor?: string;
  icon?: ReactNode;
  href?: string;
  onSelect?: () => void;
};

const MAX_PER_GROUP = 8;
/** What is short enough to stand two in a line. */
const TILES = ["Actions", "Pages"];

function matches(item: SearchItem, words: string[]) {
  const haystack = `${item.label} ${item.sublabel ?? ""} ${item.keywords ?? ""} ${item.group}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/**
 * Search bar in the top bar plus a Ctrl + K palette. Items come from the page
 * (companies on home; books, groups, entries, pages and actions in a year).
 */
export function SearchPalette({
  getItems,
  getQueryItems,
  placeholder = "Search books, groups, entries…",
  onOpen,
}: {
  getItems: () => SearchItem[];
  /** Items made from what is typed (e.g. "rent 45000" posts an entry); shown first. */
  getQueryItems?: (query: string) => SearchItem[];
  placeholder?: string;
  /** Called when the palette opens, e.g. to load entries on demand. */
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasKeyboard = useHasKeyboard();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  const listRef = useRef<HTMLDivElement>(null);

  useHotkeys(
    "ctrl+k, meta+k",
    (event) => {
      event.preventDefault();
      setOpen(true);
    },
    { enableOnFormTags: false }
  );
  // "/" goes to the filter box of the list on the page; without one it searches.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.("input, textarea, select, [contenteditable=true]")) return;
      if (document.querySelector("[role=dialog]")) return;
      event.preventDefault();
      const filter = Array.from(document.querySelectorAll<HTMLInputElement>("input[data-list-filter]")).find(
        (input) => input.offsetParent !== null
      );
      if (filter) {
        filter.focus();
        filter.select();
      } else {
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => (open ? getItems() : []), [open, getItems]);
  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = words.length ? items.filter((item) => matches(item, words)) : items.filter((item) => item.group === "Pages" || item.group === "Actions" || item.group === "Companies");
    const counts = new Map<string, number>();
    const fromQuery = words.length && getQueryItems ? getQueryItems(query) : [];
    return [...fromQuery, ...filtered].filter((item) => {
      const count = counts.get(item.group) ?? 0;
      counts.set(item.group, count + 1);
      return count < (TILES.includes(item.group) ? 12 : MAX_PER_GROUP);
    });
  }, [items, query, getQueryItems]);

  useEffect(() => setActive(0), [query, open]);
  useEffect(() => {
    if (open) onOpen?.();
  }, [open, onOpen]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item: SearchItem | undefined) => {
    if (!item) return;
    setOpen(false);
    setQuery("");
    if (item.onSelect) item.onSelect();
    else if (item.href) router.push(item.href);
  };

  const found = useMemo(() => {
    const groups = new Map<string, { item: SearchItem; index: number }[]>();
    results.forEach((item, index) => groups.set(item.group, [...(groups.get(item.group) ?? []), { item, index }]));
    return Array.from(groups);
  }, [results]);

  return (
    <>
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="bar-box"
        sx={{
          ...barHeight,
          // Takes the room the top bar has left, down to its icon.
          flex: { xs: "none", sm: "1 1 45px" },
          "&&": { minWidth: { sm: 45, lg: 180 } },
          maxWidth: { sm: 180, md: 220, lg: 320 },
          containerType: { sm: "inline-size" },
          px: { xs: 0, sm: 1.5 },
          gap: 1,
          justifyContent: { xs: "center", sm: "flex-start" },
          borderRadius: "12px",
          bgcolor: tokens.soft,
          color: { xs: "text.primary", sm: "text.secondary" },
          fontSize: 14,
          "&:hover": { bgcolor: tokens.softOver },
        }}
      >
        <Search sx={{ fontSize: 19 }} />
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, "@container (max-width: 80px)": { display: "none" }, flex: 1, textAlign: "left", whiteSpace: "nowrap" }}>
          Search…
        </Box>
        <Box
          component="span"
          sx={{
            display: { xs: "none", md: hasKeyboard ? "inline" : "none" },
            "@container (max-width: 140px)": { display: "none" },
          }}
        >
          <Kbd>{formatShortcut("ctrl+k")}</Kbd>
        </Box>
      </ButtonBase>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { height: "100%", overflow: "hidden" } }}
      >
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ ...typeBox, m: { xs: "20px 10px 6px", sm: "14px 14px 6px" }, pl: 1.5, pr: hasKeyboard ? 1.5 : 0.75, minHeight: 48, borderRadius: "16px" }}>
          <Search sx={{ color: "text.secondary" }} />
          <InputBase
            autoFocus
            fullWidth
            placeholder={placeholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((value) => Math.min(results.length - 1, value + 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((value) => Math.max(0, value - 1));
              } else if (event.key === "Enter") {
                event.preventDefault();
                choose(results[active]);
              }
            }}
            inputProps={{ enterKeyHint: "search" }}
            sx={{ fontSize: 16, fontWeight: 500 }}
          />
          {hasKeyboard ? (
            <Kbd>Esc</Kbd>
          ) : (
            <CloseButton inRow tip="" onClick={() => setOpen(false)} />
          )}
        </Stack>
        <Box ref={listRef} sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 1.25, sm: 1.75 }, pb: 1 }}>
          {found.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: "center", fontSize: 14 }}>
              Nothing matches “{query}”.
            </Typography>
          ) : (
            found.map(([group, rows]) => {
              const tiles = TILES.includes(group);
              return (
                <Box key={group} component="section" aria-label={group}>
                  <Typography sx={{ px: 0.75, pt: 1, pb: 0.5, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>{group}</Typography>
                  <Box sx={{ ...tray, ...(tiles ? { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", "& > :last-child:nth-of-type(odd)": { gridColumn: "span 2" } } : null) }}>
                    {rows.map(({ item, index }) => (
                      <ButtonBase
                        key={item.id}
                        data-index={index}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => choose(item)}
                        sx={{ ...trayLine, justifyContent: "flex-start", gap: 1.25, minWidth: 0, minHeight: tiles ? 44 : 48, px: 1.25, py: 0.5, textAlign: "left", ...(index === active ? { bgcolor: tokens.softOver } : null) }}
                      >
                        {tiles && item.icon ? (
                          <Box component="span" sx={{ display: "flex", flexShrink: 0, color: "text.secondary", "& svg": { fontSize: 20 } }}>{item.icon}</Box>
                        ) : (
                          <Monogram size={32} name={item.label} sx={{ "& svg": { fontSize: 18 } }}>
                            {item.icon}
                          </Monogram>
                        )}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>
                            {item.label}
                          </Typography>
                          {/* A page is known by its name. */}
                          {item.sublabel && group !== "Pages" ? (
                            <Typography noWrap sx={{ fontSize: 12.5, lineHeight: 1.3, color: "text.secondary" }}>
                              {item.sublabel}
                            </Typography>
                          ) : null}
                        </Box>
                        {item.right ? (
                          <Typography sx={{ ...figure, fontSize: 14.5, whiteSpace: "nowrap", color: item.rightColor ?? "text.primary" }}>
                            {item.right}
                          </Typography>
                        ) : null}
                        {hasKeyboard && index === active ? <KeyboardReturn sx={{ flexShrink: 0, fontSize: 16, color: "text.secondary" }} /> : null}
                      </ButtonBase>
                    ))}
                  </Box>
                </Box>
              );
            })
          )}
        </Box>
        <Stack direction="row" spacing={2} sx={{ px: 2.5, pt: 0.75, pb: 1.25, fontSize: 12.5, color: "text.secondary" }}>
          {hasKeyboard ? <span>↑ ↓ to move</span> : null}
          {hasKeyboard ? <span>Enter to open</span> : null}
          <span>Try “rent 45000” to post</span>
          {hasKeyboard ? <Box component="span" sx={{ ml: "auto !important" }}>? all shortcuts</Box> : null}
        </Stack>
      </Dialog>
    </>
  );
}
