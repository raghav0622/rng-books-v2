"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  ArrowDownward,
  ArrowUpward,
  AttachFile,
  ContentCopyRounded,
  DeleteOutline,
  EditOutlined,
  EventRepeatOutlined,
  HistoryOutlined,
  MoreVert,
  OpenInNew,
} from "@mui/icons-material";
import {
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  ListItemText,
  MenuItem,
} from "@mui/material";
import { Box, Dialog, IconButton, Menu, Stack, Tip } from "@/components/ui";
import { useRouter } from "@/core/navigation/useRouter";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useFYWatch } from "../../state";
import { BillsDialog, EntryDialog, HistoryDialog, RecurringDialog } from "../../windows";
import { useDeleteEntry } from "../UndoDelete";
import { BookEntry, SimpleVoucher, SpecialVoucher, Voucher } from "../_schema";
import { readSplit } from "../split";
import { DeleteEntriesDialog } from "./DeleteEntriesDialog";
import { useUpdateSpecialTransactionModal } from "./UpdateSimpleVoucher";
import { WholePayment } from "./WholePayment";

type Action = "edit" | "copy" | "repeat" | "bills" | "history" | "delete";

/** Forms keep their own open state: open them as soon as they are mounted. */
function OpenOnMount({ open }: { open: () => void }) {
  const ref = useRef(open);
  useEffect(() => ref.current(), []);
  return null;
}

function EditSpecial({ entry }: { entry: SpecialVoucher }) {
  const { open, content } = useUpdateSpecialTransactionModal(entry);
  return (
    <>
      {content}
      <OpenOnMount open={open} />
    </>
  );
}

/** Easy to press with a thumb, as tall as the entry's line. */
const TOUCH = { width: { xs: 38, md: 28 }, height: { xs: 44, md: 28 }, "& svg": { fontSize: { xs: 21, md: 18 } } };

/** One place in the row of buttons; it stays when its button is not there. */
const Slot = ({ children }: { children?: ReactNode }) => (
  <Box sx={{ width: 30, height: 30, display: "grid", placeItems: "center", flexShrink: 0 }}>{children}</Box>
);

/**
 * What you can do with one entry: edit, copy, repeat, attachments, delete.
 * An entry that is part of a payment in several books is edited, copied and
 * deleted with the others of it.
 * A click on the entry's row edits it. `menu` puts everything behind ⋮ (phones,
 * entries list); `row` gives every button its own column, delete always last
 * (a book's table). `move` swaps it with the entry of the same date above or below.
 */
export function EntryActions({
  entry,
  variant = "menu",
  move,
  clickToEdit = true,
  openBooks,
}: {
  entry: Voucher | BookEntry;
  variant?: "menu" | "row";
  move?: { up?: () => void; down?: () => void };
  /** False while a click on the row ticks it instead. */
  clickToEdit?: boolean;
  /** The menu also opens the entry's two books: for a list whose rows have no links. */
  openBooks?: boolean;
}) {
  const fy = useFYWatch();
  const router = useRouter();
  const deleteEntry = useDeleteEntry();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [asking, setAsking] = useState<(() => void) | null>(null);
  const [active, setActive] = useState<{ action: Action; key: number } | null>(null);

  const find = (id?: string | null) =>
    id
      ? fy.accounts.find((b) => b.id === id) ?? fy.ledgers.find((b) => b.id === id)
      : undefined;
  const simple = entry.transacionCategory === "simple";
  const primary = find(entry.primaryBook);
  const secondary = simple ? find(entry.secondaryBook) : undefined;
  const locked = !!fy.locked || !!primary?.locked || !!secondary?.locked;
  const bills = entry.bills?.length ?? 0;

  const start = (action: Action) => {
    setAnchor(null);
    setActive((prev) => ({ action, key: (prev?.key ?? 0) + 1 }));
  };
  const close = () => setActive(null);
  /** Asked first: it is one of several entries, here or in another company. */
  const ask = !!entry.split || !!entry.twin;
  const remove = () => (ask ? start("delete") : void deleteEntry(entry));

  // Keys on the entry's row (it has data-entry-row): Enter edit, Delete,
  // C copy, B attachments, R repeat, M menu. Read through a ref so the listener
  // always sees this render's entry.
  const marker = useRef<HTMLSpanElement>(null);
  const onRowKey = useRef<(event: KeyboardEvent) => void>(() => undefined);
  onRowKey.current = (event) => {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const row = event.currentTarget as HTMLElement;
    let run: (() => void) | null = null;
    if (key === "b") run = () => start("bills");
    else if (key === "h") run = () => start("history");
    else if (!locked && key === "enter") run = () => start("edit");
    else if (!locked && simple && primary && key === "c") run = () => start("copy");
    else if (!locked && simple && key === "r") run = () => start("repeat");
    else if (key === "m") {
      const button = row.querySelector<HTMLElement>("[aria-label='More actions']");
      run = button ? () => setAnchor(button) : null;
    } else if (!locked && simple && key === "delete") {
      // Asked first: the row has the keyboard after an edit closes, and one
      // stray key should not take an entry away.
      if (ask) run = () => start("delete");
      else run = () => setAsking(() => () => {
        // Keep the keyboard place: the next entry (or the one before) takes focus.
        const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-entry-row]")).filter(
          (r) => r.offsetParent !== null
        );
        const at = rows.indexOf(row);
        const next = rows[at + 1] ?? rows[at - 1];
        void deleteEntry(entry);
        setTimeout(() => next?.isConnected && next.focus(), 0);
      });
    }
    if (run) {
      event.preventDefault();
      event.stopPropagation();
      run();
    }
  };
  // A click anywhere on the row edits the entry, but not on a link or button in
  // it, nor when text was being selected to copy.
  const clickable = clickToEdit && !locked;
  const onRowClick = useRef<(event: MouseEvent) => void>(() => undefined);
  onRowClick.current = (event) => {
    if (!clickable || event.defaultPrevented) return;
    if ((event.target as HTMLElement).closest("a, button, input, label, [data-no-edit]")) return;
    const selection = window.getSelection();
    if (selection?.toString() && selection.containsNode(event.currentTarget as Node, true)) return;
    start("edit");
  };
  useEffect(() => {
    const row = marker.current?.closest<HTMLElement>("[data-entry-row]");
    if (!row) return;
    const listener = (event: KeyboardEvent) => onRowKey.current(event);
    const click = (event: MouseEvent) => onRowClick.current(event);
    row.addEventListener("keydown", listener);
    row.addEventListener("click", click);
    return () => {
      row.removeEventListener("keydown", listener);
      row.removeEventListener("click", click);
    };
  }, []);
  useEffect(() => {
    const row = marker.current?.closest<HTMLElement>("[data-entry-row]");
    if (row) row.style.cursor = clickable ? "pointer" : "";
  }, [clickable]);
  const rowMarker = <span ref={marker} hidden />;

  const billsIcon = bills ? (
    <Tip title={bills === 1 ? "See the attachment" : `See ${bills} attachments`}>
      <IconButton size="small" aria-label="See attachments" onClick={() => start("bills")} sx={TOUCH}>
        <AttachFile fontSize="inherit" />
      </IconButton>
    </Tip>
  ) : null;

  const item = (label: string, icon: ReactNode, run: () => void, deletes = false) => (
    <MenuItem key={label} onClick={run} sx={deletes ? { color: "error.main", "& .MuiListItemIcon-root": { color: "inherit" } } : undefined}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText>{label}</ListItemText>
    </MenuItem>
  );
  const moves = [
    { label: "Move up", Icon: ArrowUpward, run: move?.up },
    { label: "Move down", Icon: ArrowDownward, run: move?.down },
  ];

  let dialog: ReactNode = null;
  if (active?.action === "edit") {
    dialog = simple ? (
      <WholePayment key={active.key} entry={entry} onClose={close}>
        {(parts) => <EntryDialog editing={entry as SimpleVoucher} parts={parts} onClose={close} />}
      </WholePayment>
    ) : (
      <EditSpecial key={active.key} entry={entry as SpecialVoucher} />
    );
  } else if (active?.action === "copy" && primary) {
    dialog = (
      <WholePayment key={active.key} entry={entry} onClose={close}>
        {(parts) => {
          const whole = parts.length > 1 ? readSplit(parts) : null;
          return (
            <EntryDialog
              defaultBookId={whole?.book ?? primary.id}
              onClose={close}
              prefill={{
                title: "Copy entry",
                date: fireDate(entry.date),
                secondaryBook: entry.secondaryBook,
                amount: whole?.total ?? entry.amount,
                type: whole?.type ?? entry.type,
                particular: entry.particular,
                parts: whole?.parts.map(({ book, amount }) => ({ book, amount })),
                twin: entry.twin,
              }}
            />
          );
        }}
      </WholePayment>
    );
  } else if (active?.action === "delete") {
    dialog = (
      <WholePayment key={active.key} entry={entry} onClose={close}>
        {(parts) => {
          const whole = parts.length > 1 ? readSplit(parts) : null;
          return (
            <DeleteEntriesDialog
              open
              entries={(whole ? parts : [entry]) as BookEntry[]}
              title={whole ? "Delete the whole payment?" : "Delete this entry?"}
              twin={whole ? undefined : entry.twin}
              note={
                whole
                  ? `They are one payment of ${currency(whole.total).trim()}, for ${whole.parts.map((part) => find(part.book)?.name).join(" and ")}. To take out only one of them, edit it.`
                  : undefined
              }
              onClose={close}
            />
          );
        }}
      </WholePayment>
    );
  } else if (active?.action === "repeat" && entry.secondaryBook) {
    const { secondaryBook } = entry;
    dialog = (
      <WholePayment key={active.key} entry={entry} onClose={close}>
        {(parts) => {
          const whole = parts.length > 1 ? readSplit(parts) : null;
          return (
            <RecurringDialog
              onClose={close}
              prefill={{
                primaryBook: whole?.book ?? entry.primaryBook,
                secondaryBook,
                type: whole?.type ?? entry.type,
                amount: whole?.total ?? entry.amount,
                particular: entry.particular,
                parts: whole?.parts.map(({ book, amount }) => ({ book, amount })),
                date: fireDate(entry.date),
              }}
            />
          );
        }}
      </WholePayment>
    );
  } else if (active?.action === "history") {
    dialog = <HistoryDialog key={active.key} entry={entry} onClose={close} />;
  } else if (active?.action === "bills") {
    dialog = <BillsDialog key={active.key} entry={entry} readOnly={locked} onClose={close} />;
  }

  if (locked) {
    return (
      <>
        {rowMarker}
        {/* Lists leave less room at the end for the ⋮ button: without it the amount would touch the edge. */}
        {variant === "row" ? <Stack direction="row" justifyContent="flex-end">{billsIcon}</Stack> : billsIcon ?? <Box sx={{ width: 12 }} />}
        {dialog}
      </>
    );
  }

  const more = (
    <Tip title="More">
      <IconButton
        size="small"
        aria-label="More actions"
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={TOUCH}
      >
        <MoreVert fontSize="inherit" />
      </IconButton>
    </Tip>
  );

  return (
    <>
      {rowMarker}
      {variant === "row" ? (
        <Stack direction="row" justifyContent="flex-end" data-no-edit sx={{ color: "text.secondary", "& .MuiIconButton-root": { color: "inherit" } }}>
          <Slot>{billsIcon}</Slot>
          {moves.map(({ label, Icon, run }) => (
            <Slot key={label}>
              {run ? (
                <Tip title={`${label} (same date)`}>
                  <IconButton size="small" aria-label={`${label} (same date)`} onClick={run}>
                    <Icon fontSize="inherit" />
                  </IconButton>
                </Tip>
              ) : null}
            </Slot>
          ))}
          <Slot>{more}</Slot>
          <Slot>
            {simple ? (
              <Tip title="Delete entry">
                <IconButton
                  size="small"
                  aria-label="Delete entry"
                  onClick={remove}
                  sx={{ "&&:hover": { color: "error.main", bgcolor: "error.light" } }}
                >
                  <DeleteOutline fontSize="inherit" />
                </IconButton>
              </Tip>
            ) : null}
          </Slot>
        </Stack>
      ) : (
        <>
          {billsIcon}
          {more}
        </>
      )}
      {anchor ? (
        <Menu
          anchorEl={anchor}
          open
          onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{ paper: { sx: { minWidth: 200 } } }}
        >
          {[
            item("Edit", <EditOutlined fontSize="small" />, () => start("edit")),
            simple &&
              primary &&
              item("Copy entry", <ContentCopyRounded fontSize="small" />, () => start("copy")),
            simple &&
              item("Repeat every month or year", <EventRepeatOutlined fontSize="small" />, () =>
                start("repeat")
              ),
            item(bills ? "Attachments" : "Add attachment", <AttachFile fontSize="small" />, () =>
              start("bills")
            ),
            item("History", <HistoryOutlined fontSize="small" />, () => start("history")),
            ...moves.map(
              ({ label, Icon, run }) =>
                variant === "menu" &&
                run &&
                item(label, <Icon fontSize="small" />, () => {
                  setAnchor(null);
                  run();
                })
            ),
            ...(openBooks ? [primary, secondary] : []).map((book) =>
              book
                ? item(`Open ${book.name}`, <OpenInNew fontSize="small" />, () =>
                    router.push(`/company/${fy.id}/${book.recordType === "account-book" ? "account" : "ledger"}/${book.id}`)
                  )
                : null
            ),
            variant === "menu" &&
              simple &&
              item("Delete", <DeleteOutline fontSize="small" />, () => {
                setAnchor(null);
                remove();
              }, true),
          ]}
        </Menu>
      ) : null}
      {asking ? (
        <Dialog open onClose={() => setAsking(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Delete this entry?</DialogTitle>
          <DialogContent>
            {[fireDateString(entry.date), currency(entry.amount).trim(), entry.particular].filter(Boolean).join(" · ")}
          </DialogContent>
          <DialogActions>
            <Button color="inherit" onClick={() => setAsking(null)}>
              Cancel
            </Button>
            <Button
              autoFocus
              color="error"
              variant="contained"
              onClick={() => {
                setAsking(null);
                asking();
              }}
            >
              Delete
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
      {dialog}
    </>
  );
}
