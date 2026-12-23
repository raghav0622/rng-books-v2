"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { KeyboardReturn, Search } from "@mui/icons-material";
import { Box, ButtonBase, Dialog, InputBase, Stack, Typography } from "@mui/material";
import { useRouter } from "@/core/navigation/useRouter";
import React, { ReactNode, useEffect, useMemo, useRef, useState } from "react";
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
      return count < MAX_PER_GROUP;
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

  let lastGroup = "";

  return (
    <>
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label="Search"
        sx={{
          height: { xs: 36, sm: 38 },
          width: { xs: 36, sm: 180, md: 220, lg: 320 },
          px: { xs: 0, sm: 1.5 },
          gap: 1,
          justifyContent: { xs: "center", sm: "flex-start" },
          borderRadius: 2.5,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          color: "text.secondary",
          fontSize: 14,
          flexShrink: 1,
          minWidth: 36,
          transition: "border-color .15s",
          "&:hover": { borderColor: "#A1A1AA" },
        }}
      >
        <Search sx={{ fontSize: 19 }} />
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, flex: 1, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          Search…
        </Box>
        <Box
          component="span"
          sx={{
            display: { xs: "none", md: hasKeyboard ? "inline" : "none" },
            fontSize: 11,
            fontWeight: 700,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            px: 0.6,
            py: 0.1,
            whiteSpace: "nowrap",
          }}
        >
          {formatShortcut("ctrl+k")}
        </Box>
      </ButtonBase>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { borderRadius: 4, mt: { xs: 2, sm: 10 }, mx: { xs: 1.5, sm: 4 }, width: { xs: "calc(100% - 24px)" }, overflow: "hidden" } }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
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
            sx={{ fontSize: 16, fontWeight: 500 }}
          />
          <Box component="span" sx={{ display: hasKeyboard ? "inline" : "none", fontSize: 11, fontWeight: 700, color: "text.secondary", border: 1, borderColor: "divider", borderRadius: 1, px: 0.6 }}>
            Esc
          </Box>
        </Stack>
        <Box ref={listRef} sx={{ maxHeight: { xs: "60vh", sm: 440 }, overflowY: "auto", py: 0.5 }}>
          {results.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 5, textAlign: "center", fontSize: 14 }}>
              Nothing matches “{query}”.
            </Typography>
          ) : (
            results.map((item, index) => {
              const header = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              return (
                <React.Fragment key={item.group + item.id}>
                  {header ? (
                    <Typography sx={{ px: 2, pt: 1.25, pb: 0.5, fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "text.secondary" }}>
                      {header}
                    </Typography>
                  ) : null}
                  <ButtonBase
                    data-index={index}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(item)}
                    sx={{
                      display: "flex",
                      width: "calc(100% - 12px)",
                      mx: 0.75,
                      gap: 1.25,
                      px: 1.25,
                      py: 0.9,
                      borderRadius: 2,
                      textAlign: "left",
                      bgcolor: index === active ? "#F4F4F5" : "transparent",
                    }}
                  >
                    <Box
                      sx={{
                        width: 30,
                        height: 30,
                        flexShrink: 0,
                        borderRadius: 2,
                        display: "grid",
                        placeItems: "center",
                        fontSize: 13,
                        fontWeight: 800,
                        bgcolor: index === active ? "#fff" : "#F4F4F5",
                        "& svg": { fontSize: 17 },
                      }}
                    >
                      {item.icon ?? item.label?.[0]?.toUpperCase()}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>
                        {item.label}
                      </Typography>
                      {item.sublabel ? (
                        <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
                          {item.sublabel}
                        </Typography>
                      ) : null}
                    </Box>
                    {item.right ? (
                      <Typography sx={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", color: item.rightColor ?? "text.primary" }}>
                        {item.right}
                      </Typography>
                    ) : null}
                    {hasKeyboard && index === active ? <KeyboardReturn sx={{ fontSize: 16, color: "text.secondary" }} /> : null}
                  </ButtonBase>
                </React.Fragment>
              );
            })
          )}
        </Box>
        <Stack direction="row" spacing={2} sx={{ px: 2, py: 1, borderTop: 1, borderColor: "divider", bgcolor: "#FAFAFA", fontSize: 12, color: "text.secondary" }}>
          {hasKeyboard ? <span>↑ ↓ to move</span> : null}
          {hasKeyboard ? <span>Enter to open</span> : null}
          <Box component="span" sx={{ display: { xs: hasKeyboard ? "none" : "inline", sm: "inline" } }}>Try “rent 45000” to post</Box>
          {hasKeyboard ? <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, ml: "auto !important" }}>? all shortcuts</Box> : null}
        </Stack>
      </Dialog>
    </>
  );
}
