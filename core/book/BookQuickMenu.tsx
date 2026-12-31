"use client";

import {
  ContentCopyRounded,
  EditOutlined,
  LockOpenOutlined,
  LockOutlined,
  MoreVert,
  NoteAddOutlined,
  OpenInNew,
  PlaylistAddOutlined,
  VisibilityOutlined,
} from "@mui/icons-material";
import { Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import { IconButton, Menu } from "@/components/ui";
import Link from "@/core/navigation/Link";
import React, { MouseEvent, useState } from "react";
import { useKeyboard } from "../keyboard/keyboardContext";
import { AccountBook, useAccountAPI } from "../account";
import { useUpdateAccountModal } from "../account/components/UpdateAccountModal";
import { LedgerBook, useLedgerAPI, useUpdateLedgerModal } from "../ledger";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";
import { bookDetails, bookDetailsText, useCopy } from "./BookDetails";

type AnchorProps = { anchor: HTMLElement | null; close: () => void };

type MenuProps = {
  href: string;
  locked: boolean;
  onEdit: () => void;
  onToggleLock: () => void;
  onPreview?: () => void;
  bookForEntry: AccountBook | LedgerBook;
} & AnchorProps;

function QuickMenu({ href, locked, onEdit, onToggleLock, onPreview, bookForEntry, anchor, close }: MenuProps) {
  const fy = useFYWatch();
  const keyboard = useKeyboard();
  const openEntry = keyboard?.openEntry;
  const stop = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const run = (action?: () => void) => (event: MouseEvent) => {
    stop(event);
    close();
    action?.();
  };
  const editsLocked = !!fy.locked;
  const { copy, snackbar } = useCopy();
  const copyDetails = () =>
    copy(
      bookDetailsText(bookDetails(bookForEntry, fy.groups?.find((g) => g.id === bookForEntry.group)?.name)),
      "Book details"
    );

  return (
    <>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        onClick={stop}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 210 } } }}
      >
        {!editsLocked && !locked ? (
          <MenuItem onClick={run(() => openEntry?.({ bookId: bookForEntry.id }))}>
            <ListItemIcon><NoteAddOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>New entry</ListItemText>
          </MenuItem>
        ) : null}
        {!editsLocked && !locked ? (
          <MenuItem onClick={run(() => keyboard?.openMany(bookForEntry.id))}>
            <ListItemIcon><PlaylistAddOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Many entries</ListItemText>
          </MenuItem>
        ) : null}
        {onPreview ? (
          <MenuItem onClick={run(onPreview)}>
            <ListItemIcon><VisibilityOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Last 10 entries</ListItemText>
          </MenuItem>
        ) : null}
        {!editsLocked ? (
          <MenuItem onClick={run(onEdit)}>
            <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>Edit details</ListItemText>
          </MenuItem>
        ) : null}
        {!editsLocked ? (
          <MenuItem onClick={run(onToggleLock)}>
            <ListItemIcon>
              {locked ? <LockOpenOutlined fontSize="small" /> : <LockOutlined fontSize="small" />}
            </ListItemIcon>
            <ListItemText>{locked ? "Unlock book" : "Lock book"}</ListItemText>
          </MenuItem>
        ) : null}
        <MenuItem onClick={run(copyDetails)}>
          <ListItemIcon><ContentCopyRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Copy details</ListItemText>
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <MenuItem component={Link} href={href} onClick={close}>
          <ListItemIcon><OpenInNew fontSize="small" /></ListItemIcon>
          <ListItemText>Open full statement</ListItemText>
        </MenuItem>
      </Menu>
      {snackbar}
    </>
  );
}

function AccountQuickMenu({ account, href, ...menu }: { account: AccountBook; href: string } & AnchorProps) {
  const { updateAccountState } = useAccountAPI();
  const { open, content } = useUpdateAccountModal(account);
  const preview = useStatementPreview();
  return (
    <>
      {content}
      <QuickMenu
        {...menu}
        href={href}
        locked={!!account.locked}
        bookForEntry={account}
        onEdit={open}
        onToggleLock={() => updateAccountState(account.id, (prev) => ({ locked: !prev.locked }))}
        onPreview={
          preview ? () => preview({ type: "book", id: account.id, recordType: "account-book" }) : undefined
        }
      />
    </>
  );
}

function LedgerQuickMenu({ ledger, href, ...menu }: { ledger: LedgerBook; href: string } & AnchorProps) {
  const { updateLedgerState } = useLedgerAPI();
  const { open, content } = useUpdateLedgerModal(ledger);
  const preview = useStatementPreview();
  return (
    <>
      {content}
      <QuickMenu
        {...menu}
        href={href}
        locked={!!ledger.locked}
        bookForEntry={ledger}
        onEdit={open}
        onToggleLock={() => updateLedgerState(ledger.id, (prev) => ({ locked: !prev.locked }))}
        onPreview={
          preview ? () => preview({ type: "book", id: ledger.id, recordType: "ledger-book" }) : undefined
        }
      />
    </>
  );
}

/**
 * "⋮" menu on a book row: new entry, preview, edit, lock — without opening the
 * book. Its dialogs are made when it is first opened: a page has a hundred rows.
 */
export function BookQuickMenu({ kind, id }: { kind: "account" | "ledger"; id: string }) {
  const [used, setUsed] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton
        size="small"
        title="Quick actions"
        aria-label="Quick actions"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setUsed(true);
          setAnchor(event.currentTarget);
        }}
        onMouseDown={(event) => event.stopPropagation()}
        sx={{ width: { xs: 38, md: 28 }, height: { xs: 42, md: 28 }, borderRadius: { xs: 1.5, md: "50%" }, color: "text.secondary", "& svg": { fontSize: { xs: 20, md: 18 } } }}
      >
        <MoreVert />
      </IconButton>
      {used ? <OpenedMenu kind={kind} id={id} anchor={anchor} close={() => setAnchor(null)} /> : null}
    </>
  );
}

function OpenedMenu({ kind, id, ...menu }: { kind: "account" | "ledger"; id: string } & AnchorProps) {
  const fy = useFYWatch();
  const href = `/company/${fy.id}/${kind}/${id}`;
  if (kind === "account") {
    const account = fy.accounts.find((row) => row.id === id);
    return account ? <AccountQuickMenu account={account} href={href} {...menu} /> : null;
  }
  const ledger = fy.ledgers.find((row) => row.id === id);
  return ledger ? <LedgerQuickMenu ledger={ledger} href={href} {...menu} /> : null;
}
