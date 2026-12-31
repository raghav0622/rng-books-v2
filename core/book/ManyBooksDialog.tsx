"use client";

import { Amount, Box, ButtonBase, Dialog, IconButton, Stack, Typography } from "@/components/ui";
import { MoreLines } from "@/components/MoreLines";
import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { Close } from "@mui/icons-material";
import { Autocomplete, Button, DialogActions, DialogContent, TextField } from "@mui/material";
import { type ClipboardEvent, type KeyboardEvent, useMemo, useRef, useState } from "react";
import type { Group } from "../group";
import { inColour } from "../group/Block";
import { useGroupColours } from "../group/useColours";
import { KeyboardOnly } from "../keyboard/hasKeyboard";
import { useFYWatch } from "../state";
import { AskToClose } from "../theme/AskToClose";
import { figure, tokens } from "../theme/theme";
import { balanceColor, drCr } from "../utils/drcr";
import { addLines, withEmptyLines } from "../utils/emptyLines";
import { alphabetical } from "../utils/sortOrder";
import { EntryHead } from "../voucher/components/EntryHead";
import { SumInput } from "../voucher/components/SumInput";
import { typeFromAmountKey, typeFromKey } from "../voucher/keyboardEntry";
import { useYearContext } from "../year/context";
import { type BookLine, type ManyKind, bookProblems, groupsOfLines, isLineUsed, makeBooks, newBookLine, pasteBooks, readBooks } from "./manyBooks";

const LEAST = 8;
const withRoom = (lines: BookLine[]) => withEmptyLines(lines, LEAST, isLineUsed, newBookLine);

/** Group and name in one row, also on a phone. */
const ledgerGrid = { display: "grid", gridTemplateColumns: { xs: "28px minmax(0, 1fr) minmax(0, 1.2fr) 34px", sm: "32px minmax(0, 1fr) minmax(0, 1.4fr) 34px" }, gridTemplateAreas: `"no group name x"` } as const;
/** With the opening balance a line is one row, on a phone two. */
const accountGrid = {
  display: "grid",
  gridTemplateColumns: { xs: "26px minmax(0, 1fr) 42px 104px 32px", sm: "32px minmax(0, 1fr) minmax(0, 1.3fr) 50px 130px 34px" },
  gridTemplateAreas: { xs: `"no name name name x" "no group type amount x"`, sm: `"no group name type amount x"` },
} as const;
const cell = { minWidth: 0, minHeight: 42, display: "flex", alignItems: "center", borderLeft: `1px solid ${tokens.lineStrong}`, "&:focus-within": { boxShadow: `inset 0 0 0 2px ${tokens.inkSoft}` } } as const;
const input = { width: "100%", height: 42, minWidth: 0, px: 1, border: 0, outline: "0 !important", bgcolor: "transparent", color: "inherit", font: "inherit", fontSize: 15, "&::placeholder": { color: tokens.muted, opacity: 1 } } as const;
const red = { boxShadow: "inset 0 0 0 2px #A2453B" } as const;

/** Books by the dozen: a line for each with its group and name, accounts with their opening balance too. */
export function ManyBooksDialog({ kind, initialGroup, onClose }: { kind: ManyKind; initialGroup: string | null; onClose: () => void }) {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const colours = useGroupColours();
  const isAccount = kind === "account";
  const grid = isAccount ? accountGrid : ledgerGrid;
  const groups = useMemo(() => alphabetical(fy.groups.filter((group) => group.recordType === "group" && group.type === (isAccount ? "Account" : "Ledger"))) as Group[], [fy.groups, isAccount]);
  const [lines, setLines] = useState<BookLine[]>(() => withRoom([]));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const own = groupsOfLines(lines, initialGroup);
  const problems = bookProblems(lines, initialGroup, (isAccount ? fy.accounts : fy.ledgers).map((book) => book.name));
  const made = readBooks(lines, initialGroup);
  const total = made.reduce((sum, { opening }) => sum + Math.round(opening * 100), 0) / 100;
  const wrongAt = lines.findIndex(({ key }) => problems.has(key));
  const said = tried && wrongAt >= 0 ? `Line ${wrongAt + 1}: ${Object.values(problems.get(lines[wrongAt].key)!)[0]}` : error;

  const change = (key: string, next: Partial<BookLine>) => {
    setError("");
    setLines((now) => {
      const groupsNow = groupsOfLines(now, initialGroup);
      return withRoom(
        now.map((line) => {
          if (line.key !== key) return line;
          const changed = { ...line, ...next };
          // Once used it stands by itself: a group changed above does not reach it.
          return isLineUsed(changed) && changed.groupId === undefined ? { ...changed, groupId: groupsNow.get(key) } : changed;
        })
      );
    });
  };
  const goTo = (box: HTMLInputElement | null | undefined) => (box?.focus(), box?.select(), box?.scrollIntoView({ block: "nearest" }));
  const boxes = () => Array.from(sheet.current?.querySelectorAll<HTMLInputElement>("[data-cell] input") ?? []);
  const step = (from: EventTarget | null, by: 1 | -1) => {
    const place = (from as HTMLElement).closest("[data-cell]");
    const all = boxes().filter((box) => box === from || box.closest("[data-cell]")!.getAttribute("data-cell") !== "group" || !box.value);
    const at = all.findIndex((box) => box === from);
    goTo(at < 0 ? all.find((box) => place && place.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) : all[at + by]);
  };

  const create = async () => {
    if (busy) return;
    setTried(true);
    if (wrongAt >= 0) {
      const { key } = lines[wrongAt];
      return goTo(sheet.current?.querySelector<HTMLInputElement>(`[data-line="${key}"] [data-cell="${Object.keys(problems.get(key)!)[0]}"] input`));
    }
    if (!made.length) return setError("Type the first name.");
    setBusy(true);
    try {
      await mutate((draft) => makeBooks(draft, kind, made, fireDate(fy.fyStart)));
      onClose();
    } catch (err) {
      setError(err instanceof APIError ? err.message : "They could not be created. Try again.");
      setBusy(false);
    }
  };
  const latest = useRef(create);
  latest.current = create;

  const paste = (event: ClipboardEvent, at: number) => {
    const text = event.clipboardData.getData("text");
    if (!/[\t\n]/.test(text.trim())) return;
    event.preventDefault();
    const rows = pasteBooks(kind, text);
    setLines((now) => {
      const before = now.slice(0, at);
      const groupId = groupsOfLines(now, initialGroup).get(now[at].key);
      // Where there are lines below already, they stay.
      return withRoom([...before, ...rows.map((row) => ({ ...row, groupId })), ...now.slice(isLineUsed(now[at]) ? at : at + 1).filter(isLineUsed)]);
    });
  };

  const close = () => (busy ? undefined : made.length ? setLeaving(true) : onClose());
  return (
    <>
      <Dialog open onClose={close} fullWidth maxWidth={isAccount ? "md" : "sm"}>
        <Box
          component="form"
          noValidate
          autoComplete="off"
          sx={{ display: "contents" }}
          onSubmit={(event: React.FormEvent) => (event.preventDefault(), void create())}
          onKeyDownCapture={(event: KeyboardEvent) => {
            // Before the list of groups, which takes every Enter for a pick.
            if (event.key !== "Enter" || !event.shiftKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            event.stopPropagation();
            step(event.target, -1);
          }}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            if (event.ctrlKey || event.metaKey) {
              event.preventDefault();
              setTimeout(() => void latest.current());
              return;
            }
            const button = (event.target as HTMLElement).closest("button");
            if (event.defaultPrevented || (button && !button.closest("[data-cell]"))) return;
            event.preventDefault();
            step(event.target, 1);
          }}
        >
          <EntryHead title={`Many ${kind}s`} onClose={close} />
          <DialogContent sx={{ flex: "1 1 auto", px: { xs: "12px", sm: 2 }, pb: 1 }}>
            <Box ref={sheet} sx={{ border: `1px solid ${tokens.faint}`, borderRadius: "14px", overflow: "clip" }}>
              <Box aria-hidden sx={{ ...grid, display: { xs: "none", sm: "grid" }, bgcolor: tokens.soft, fontSize: 13, fontWeight: 600, color: "text.secondary", "& > *": { py: 0.6, px: 1 } }}>
                <Box sx={{ gridArea: "no", px: "0 !important", textAlign: "center" }}>#</Box>
                <Box sx={{ gridArea: "group", borderLeft: `1px solid ${tokens.lineStrong}` }}>Group</Box>
                <Box sx={{ gridArea: "name", borderLeft: `1px solid ${tokens.lineStrong}` }}>Name</Box>
                {isAccount ? <Box sx={{ gridColumn: "4 / 6", gridRow: 1, borderLeft: `1px solid ${tokens.lineStrong}`, textAlign: "right" }}>Opening balance ₹</Box> : null}
              </Box>
              {lines.map((line, at) => {
                const { key, type } = line;
                const used = isLineUsed(line);
                const wrong = (tried && problems.get(key)) || {};
                const group = groups.find((one) => one.id === own.get(key)) ?? null;
                const colour = used && group ? colours.get(group.id) : undefined;
                const under = isAccount ? { borderTop: { xs: `1px solid ${tokens.line}`, sm: 0 } } : null;
                const side = type === "CR" ? "success.main" : "error.main";
                return (
                  <Box key={key} data-line={key} role="group" aria-label={`Line ${at + 1}`} sx={{ ...grid, borderTop: `1px solid ${tokens.lineStrong}`, "&:first-of-type": { borderTop: { xs: 0, sm: `1px solid ${tokens.lineStrong}` } } }}>
                    <Box sx={{ gridArea: "no", display: "grid", placeItems: "center", fontSize: 13, color: used ? "text.secondary" : tokens.faint }}>{at + 1}</Box>
                    <Box data-cell="group" title={wrong.group} style={inColour(colour)} sx={{ gridArea: "group", ...cell, ...under, bgcolor: colour ? "var(--c)" : undefined, "& input": { color: used ? undefined : tokens.faint }, "&&& .MuiOutlinedInput-root": { bgcolor: "transparent", pl: "4px", pr: "26px" }, "&&& .MuiAutocomplete-input": { px: "4px" }, "& .MuiAutocomplete-endAdornment": { right: "0 !important" }, "& .MuiOutlinedInput-notchedOutline": { border: 0 }, "& .MuiAutocomplete-clearIndicator": { display: "none" }, ...(wrong.group ? red : null) }}>
                      <Autocomplete
                        fullWidth
                        size="small"
                        options={groups}
                        value={group}
                        autoHighlight
                        openOnFocus
                        getOptionLabel={(option) => option.name}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        onChange={(_, next) => (change(key, { groupId: next?.id ?? null }), setTimeout(() => goTo(sheet.current?.querySelector<HTMLInputElement>(`[data-line="${key}"] [data-cell="name"] input`))))}
                        renderInput={(params) => <TextField {...params} placeholder="Group" inputProps={{ ...params.inputProps, "aria-label": "Group" }} />}
                      />
                    </Box>
                    <Box data-cell="name" title={wrong.name} sx={{ gridArea: "name", ...cell, ...(wrong.name ? red : null) }}>
                      <Box component="input" aria-label="Name" placeholder={at ? "" : `Name of the ${kind}`} autoCapitalize="words" value={line.name} onPaste={(event: ClipboardEvent) => paste(event, at)} onChange={(event: React.ChangeEvent<HTMLInputElement>) => change(key, { name: event.target.value })} sx={{ ...input, fontWeight: 600 }} />
                    </Box>
                    {isAccount ? <>
                    <Box data-cell="type" sx={{ gridArea: "type", ...cell, ...under }}>
                      <ButtonBase
                        aria-label={`${type}: change to ${type === "CR" ? "DR" : "CR"}`}
                        onClick={() => change(key, { type: type === "CR" ? "DR" : "CR" })}
                        onKeyDown={(event) => {
                          const next = event.ctrlKey || event.metaKey || event.altKey ? null : typeFromKey(event.key);
                          if (next) (event.preventDefault(), change(key, { type: next }));
                        }}
                        sx={{ width: "100%", height: 42, fontSize: 13.5, fontWeight: 700, color: used ? side : tokens.faint }}
                      >
                        {type}
                      </ButtonBase>
                    </Box>
                    <Box data-cell="amount" title={wrong.amount} sx={{ gridArea: "amount", ...cell, ...under, ...(wrong.amount ? red : null) }}>
                      <Box
                        component={SumInput}
                        aria-label="Opening balance"
                        inputMode="decimal"
                        placeholder={at ? "" : "Opening"}
                        value={line.amountText}
                        onValue={(amountText: string) => change(key, { amountText })}
                        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                          const next = typeFromAmountKey(event, type, event.currentTarget.selectionStart === 0);
                          if (next) (event.preventDefault(), change(key, { type: next }));
                        }}
                        sx={{ ...input, ...figure, textAlign: "right", color: side }}
                      />
                    </Box>
                    </> : null}
                    <Box sx={{ gridArea: "x", display: "grid", placeItems: "center", borderLeft: `1px solid ${tokens.lineStrong}` }}>
                      {used ? (
                        <IconButton tabIndex={-1} size="small" aria-label={`Remove line ${at + 1}`} onClick={() => setLines((now) => withRoom(now.filter((one) => one.key !== key)))} sx={{ color: "text.secondary" }}>
                          <Close sx={{ fontSize: 17 }} />
                        </IconButton>
                      ) : null}
                    </Box>
                  </Box>
                );
              })}
            </Box>
            <MoreLines onClick={() => setLines((now) => addLines(now, 10, newBookLine))} />
            <Typography sx={{ px: 0.5, pt: 0.5, fontSize: 13, color: "text.secondary" }}>
              {isAccount ? "CR: money you have. DR: money you owe. Names and balances can be pasted from Excel into a Name box." : "A column of names can be pasted from Excel into a Name box."}
            </Typography>
          </DialogContent>
          <DialogActions sx={{ gap: 1.5, flexShrink: 0 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {said ? (
                <Typography role="alert" sx={{ fontSize: 14, fontWeight: 600, color: "error.main" }}>{said}</Typography>
              ) : total ? (
                <Stack direction="row" flexWrap="wrap" columnGap={1} sx={{ ...figure, fontSize: 15 }}>
                  <span>Together</span>
                  <Box component="span" sx={{ color: balanceColor(total) }}><Amount value={total} dc={drCr(total, "account")} /></Box>
                </Stack>
              ) : null}
              <KeyboardOnly>
                <Typography variant="caption" color="text.secondary" component="div">Enter: next · Shift + Enter: back{isAccount ? " · C / D in the amount" : ""} · Ctrl + Enter: create</Typography>
              </KeyboardOnly>
            </Box>
            <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48, borderRadius: "16px", fontSize: 16.5, fontWeight: 700, whiteSpace: "nowrap" }}>
              {made.length ? `Create ${made.length} ${kind}${made.length === 1 ? "" : "s"}` : `Create ${kind}s`}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      {leaving ? <AskToClose onClose={onClose} onStay={() => setLeaving(false)} /> : null}
    </>
  );
}
