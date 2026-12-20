"use client";

import { fireDate } from "@/schema-utils";
import {
  AttachFile,
  ContentCopyRounded,
  Delete,
  DeleteOutline,
  Edit,
  EditOutlined,
  EventRepeatOutlined,
  MoreVert,
} from "@mui/icons-material";
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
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
const RecurringDialog = dynamic(
  () => import("../../recurring/RecurringDialog").then((m) => m.RecurringDialog),
  { ssr: false }
);

type Action = "edit" | "copy" | "repeat" | "bills";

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

/**
 * What you can do with one entry: edit, copy, repeat every month, bills, delete.
 * `menu` puts everything behind ⋮ (phones, entries list); `icons` keeps edit
 * and delete one click away (desktop statement).
 */
export function EntryActions({
  entry,
  variant = "menu",
}: {
  entry: Voucher | BookEntry;
  variant?: "menu" | "icons";
}) {
  const fy = useFYWatch();
  const deleteEntry = useDeleteEntry();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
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
  } else if (active?.action === "bills") {
    dialog = <BillsDialog key={active.key} entry={entry} readOnly={locked} onClose={close} />;
  }

  if (locked) {
    return (
      <>
        {billsIcon}
        {dialog}
      </>
    );
  }

  return (
    <>
      {billsIcon}
      {variant === "icons" ? (
        <>
          <Tooltip title="Edit entry">
            <IconButton size="small" aria-label="Edit entry" onClick={() => start("edit")}>
              <Edit fontSize="inherit" />
            </IconButton>
          </Tooltip>
          {simple ? (
            <Tooltip title="Delete entry">
              <IconButton
                size="small"
                aria-label="Delete entry"
                onClick={() => void deleteEntry(entry)}
              >
                <Delete fontSize="inherit" />
              </IconButton>
            </Tooltip>
          ) : null}
        </>
      ) : null}
      <Tooltip title="More">
        <IconButton
          size="small"
          aria-label="More actions"
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <MoreVert fontSize="inherit" />
        </IconButton>
      </Tooltip>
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
            variant === "menu" &&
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
            variant === "menu" &&
              simple &&
              item("Delete", <DeleteOutline fontSize="small" />, () => {
                setAnchor(null);
                void deleteEntry(entry);
              }),
          ]}
        </Menu>
      ) : null}
      {dialog}
    </>
  );
}
