"use client";

import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  AttachFile,
  ContentCopyRounded,
  DeleteOutline,
  EditOutlined,
  EventRepeatOutlined,
  HistoryOutlined,
  MoreVert,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
} from "@mui/material";
import dynamic from "next/dynamic";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useFYWatch } from "../../state";
import { useDeleteEntry } from "../UndoDelete";
import { BookEntry, SimpleVoucher, SpecialVoucher, Voucher } from "../_schema";
import { CreateVoucherModal } from "./CreateVoucher";
import {
  useUpdateSpecialTransactionModal,
  useUpdateTransactionModal,
} from "./UpdateSimpleVoucher";

// Opened now and then, so they are not part of every page's first load.
const BillsDialog = dynamic(
  () => import("../../bills/BillsDialog").then((m) => m.BillsDialog),
  { ssr: false }
);
const HistoryDialog = dynamic(
  () => import("./HistoryDialog").then((m) => m.HistoryDialog),
  { ssr: false }
);
const RecurringDialog = dynamic(
  () => import("../../recurring/RecurringDialog").then((m) => m.RecurringDialog),
  { ssr: false }
);

type Action = "edit" | "copy" | "repeat" | "bills" | "history";

/** Forms keep their own open state: open them as soon as they are mounted. */
function OpenOnMount({ open }: { open: () => void }) {
  const ref = useRef(open);
  useEffect(() => ref.current(), []);
  return null;
}

function EditSimple({ entry }: { entry: SimpleVoucher }) {
  const { open, content } = useUpdateTransactionModal(entry);
  return (
    <>
      {content}
      <OpenOnMount open={open} />
    </>
  );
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

/** One place in the row of buttons; it stays when its button is not there. */
const Slot = ({ children }: { children?: ReactNode }) => (
  <Box sx={{ width: 30, height: 30, display: "grid", placeItems: "center", flexShrink: 0 }}>{children}</Box>
);

/**
 * What you can do with one entry: edit, copy, repeat every month, bills, delete.
 * A click on the entry's row edits it. `menu` puts everything behind ⋮ (phones,
 * entries list); `row` gives every button its own column, delete always last
 * (a book's table), with `move` for the up and down arrows.
 */
export function EntryActions({
  entry,
  variant = "menu",
  move,
  clickToEdit = true,
}: {
  entry: Voucher | BookEntry;
  variant?: "menu" | "row";
  move?: { up?: ReactNode; down?: ReactNode };
  /** False while a click on the row ticks it instead. */
  clickToEdit?: boolean;
}) {
  const fy = useFYWatch();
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

  // Keys on the entry's row (it has data-entry-row): Enter edit, Delete,
  // C copy, B bills, R repeat, M menu. Read through a ref so the listener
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
      run = () => setAsking(() => () => {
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
    <Tooltip title={bills === 1 ? "See the bill" : `See ${bills} bills`}>
      <IconButton size="small" aria-label="See bills" onClick={() => start("bills")}>
        <AttachFile fontSize="inherit" />
      </IconButton>
    </Tooltip>
  ) : null;

  const item = (label: string, icon: ReactNode, run: () => void) => (
    <MenuItem key={label} onClick={run}>
      <ListItemIcon>{icon}</ListItemIcon>
      <ListItemText>{label}</ListItemText>
    </MenuItem>
  );

  let dialog: ReactNode = null;
  if (active?.action === "edit") {
    dialog = simple ? (
      <EditSimple key={active.key} entry={entry as SimpleVoucher} />
    ) : (
      <EditSpecial key={active.key} entry={entry as SpecialVoucher} />
    );
  } else if (active?.action === "copy" && primary) {
    dialog = (
      <CreateVoucherModal
        key={active.key}
        book={primary}
        prefill={{
          date: fireDate(entry.date),
          secondaryBook: entry.secondaryBook,
          amount: entry.amount,
          type: entry.type,
          particular: entry.particular,
        }}
      >
        {(open) => <OpenOnMount open={open} />}
      </CreateVoucherModal>
    );
  } else if (active?.action === "repeat" && entry.secondaryBook) {
    dialog = (
      <RecurringDialog
        key={active.key}
        onClose={close}
        prefill={{
          primaryBook: entry.primaryBook,
          secondaryBook: entry.secondaryBook,
          type: entry.type,
          amount: entry.amount,
          particular: entry.particular,
          date: fireDate(entry.date),
        }}
      />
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
        {variant === "row" ? <Stack direction="row" justifyContent="flex-end">{billsIcon}</Stack> : billsIcon}
        {dialog}
      </>
    );
  }

  const more = (
    <Tooltip title="More">
      <IconButton
        size="small"
        aria-label="More actions"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVert fontSize="inherit" />
      </IconButton>
    </Tooltip>
  );

  return (
    <>
      {rowMarker}
      {variant === "row" ? (
        <Stack direction="row" justifyContent="flex-end" data-no-edit sx={{ color: "text.secondary", "& .MuiIconButton-root": { color: "inherit" } }}>
          <Slot>{billsIcon}</Slot>
          <Slot>{move?.up}</Slot>
          <Slot>{move?.down}</Slot>
          <Slot>{more}</Slot>
          <Slot>
            {simple ? (
              <Tooltip title="Delete entry">
                <IconButton
                  size="small"
                  aria-label="Delete entry"
                  onClick={() => void deleteEntry(entry)}
                  sx={{ "&&:hover": { color: "error.main", bgcolor: "error.light" } }}
                >
                  <DeleteOutline fontSize="inherit" />
                </IconButton>
              </Tooltip>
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
              item("Repeat every month", <EventRepeatOutlined fontSize="small" />, () =>
                start("repeat")
              ),
            item(bills ? "Bills" : "Add bill", <AttachFile fontSize="small" />, () =>
              start("bills")
            ),
            item("History", <HistoryOutlined fontSize="small" />, () => start("history")),
            variant === "menu" &&
              simple &&
              item("Delete", <DeleteOutline fontSize="small" />, () => {
                setAnchor(null);
                void deleteEntry(entry);
              }),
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
