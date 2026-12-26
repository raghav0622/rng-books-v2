"use client";
import { groupsThenBooks } from "../utils/sortOrder";

import { currency, fireDateString } from "@/schema-utils";
import { ArrowForward, Close, FolderOutlined } from "@mui/icons-material";
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "@/core/navigation/Link";
import React, { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { Group } from "../group";
import { useFYWatch } from "../state";
import { balanceColor, drCr, kindOfRecord, money } from "../utils/drcr";
import { TransactionDetail } from "../voucher/components/TransactionReport";
import { EntryActions } from "../voucher/components/EntryActions";
import { usePhoneLayout } from "@/components/LongList";
import { ShortcutIconButton } from "@/components/ShortcutIconButton";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { NewEntryButton } from "../voucher/components/NewEntryButton";
import { AccountToolbar } from "../book/AccountToolbar";
import { LedgerToolbar } from "../book/LedgerToolbar";
import { BookQuickMenu } from "../book/BookQuickMenu";
import { GroupToolbar } from "../group/components/GroupToolbar";
import { useManyBooksDialog } from "../book/ManyBooksDialog";
import { PlaylistAddOutlined } from "@mui/icons-material";
import { AccountBook } from "../account/_schema";
import { LedgerBook } from "../ledger/_schema";
import { BookEntry } from "../voucher/_schema";
import { useBookEntries } from "../year/hooks";

export type PreviewTarget =
  | { type: "book"; id: string; recordType: "account-book" | "ledger-book" }
  | { type: "group"; id: string };

const PreviewContext = createContext<((target: PreviewTarget) => void) | null>(null);

/** Returns the opener when a preview provider is mounted, else null. */
export const useStatementPreview = () => useContext(PreviewContext);

export function StatementPreviewProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<PreviewTarget[]>([]);
  const current = stack[stack.length - 1];
  const fy = useFYWatch();
  // Its book or group was deleted: close every window, not just the last one.
  const gone =
    !!current &&
    !(current.type === "group" ? fy.groups : current.recordType === "account-book" ? fy.accounts : fy.ledgers).some(
      (row) => row.id === current.id
    );
  useEffect(() => {
    if (gone) setStack([]);
  }, [gone]);

  return (
    <PreviewContext.Provider value={(target) => setStack((prev) => [...prev, target])}>
      {children}
      <Dialog
        open={!!current && !gone}
        onClose={() => setStack([])}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            mt: { sm: 10 },
            maxHeight: { sm: "calc(100vh - 120px)" },
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        {current ? (
          <PreviewBody
            key={current.type + current.id}
            target={current}
            canGoBack={stack.length > 1}
            onBack={() => setStack((prev) => prev.slice(0, -1))}
            onClose={() => setStack([])}
            onOpen={(target) => setStack((prev) => [...prev, target])}
          />
        ) : null}
      </Dialog>
    </PreviewContext.Provider>
  );
}

function Header({
  eyebrow,
  title,
  balance,
  label,
  onClose,
  onBack,
  actions,
}: {
  eyebrow: string;
  title: string;
  balance: number;
  label: string;
  onClose: () => void;
  onBack?: () => void;
  /** What can be done with it (lock, edit, delete): under the balance, or behind ⋮ on phones. */
  actions?: ReactNode;
}) {
  const phone = usePhoneLayout();
  return (
    <Stack
      direction="row"
      alignItems="flex-start"
      spacing={1.5}
      sx={{ px: { xs: 2, sm: 2.5 }, pt: 2.25, pb: 1.75, borderBottom: 1, borderColor: "divider" }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          sx={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "text.secondary" }}
        >
          {onBack ? (
            <ButtonBase onClick={onBack} sx={{ fontSize: "inherit", fontWeight: "inherit", color: "text.primary", mr: 0.75 }}>
              ← Back
            </ButtonBase>
          ) : null}
          {eyebrow}
        </Typography>
        <Typography sx={{ fontWeight: 800, fontSize: 19, letterSpacing: -0.4, lineHeight: 1.25 }}>
          {title}
        </Typography>
        <Typography sx={{ mt: 0.25, fontWeight: 800, fontSize: 15, color: balanceColor(balance) }}>
          {label}
        </Typography>
        {actions && !phone ? (
          <Stack direction="row" alignItems="center" spacing={0.25} sx={{ mt: 0.75, ml: -0.75, flexWrap: "wrap" }}>
            {actions}
          </Stack>
        ) : null}
      </Box>
      {actions && phone ? <ToolbarMenu label="More">{actions}</ToolbarMenu> : null}
      <Tooltip title="Close">
        <IconButton aria-label="Close" onClick={onClose} sx={{ mr: "-6px !important", ml: { xs: "4px !important" } }}>
          <Close />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

function PreviewBody({
  target,
  canGoBack,
  onBack,
  onClose,
  onOpen,
}: {
  target: PreviewTarget;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
  onOpen: (target: PreviewTarget) => void;
}) {
  return target.type === "book" ? (
    <BookPreview target={target} onBack={canGoBack ? onBack : undefined} onClose={onClose} />
  ) : (
    <GroupPreview id={target.id} onBack={canGoBack ? onBack : undefined} onClose={onClose} onOpen={onOpen} />
  );
}

function BookPreview({
  target,
  onBack,
  onClose,
}: {
  target: Extract<PreviewTarget, { type: "book" }>;
  onBack?: () => void;
  onClose: () => void;
}) {
  const { book, loading, fy } = useBookEntries(target.id);
  const kind = kindOfRecord(target.recordType);

  if (!book || !fy) {
    return (
      <Box sx={{ p: 4, textAlign: "center" }}>
        <Typography color="text.secondary">This book is not in the year.</Typography>
      </Box>
    );
  }

  const entries = book.transactions as BookEntry[];
  const last = entries.slice(-10).reverse();
  const href = `/company/${fy.id}/${kind}/${book.id}`;

  return (
    <>
      <Header
        eyebrow={(kind === "account" ? "Account" : "Ledger") + " · last 10 entries"}
        title={book.name}
        balance={book.balance}
        label={money(book.balance, kind)}
        onClose={onClose}
        onBack={onBack}
        actions={
          kind === "account" ? (
            <AccountToolbar account={book as AccountBook} />
          ) : (
            <LedgerToolbar ledger={book as LedgerBook} />
          )
        }
      />
      <Box sx={{ overflowY: "auto", flex: 1, minHeight: 120 }}>
        {loading && entries.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 5 }}>
            <CircularProgress size={22} sx={{ color: "text.primary" }} />
          </Stack>
        ) : last.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 5, textAlign: "center" }}>
            No entries in this book yet.
          </Typography>
        ) : (
          last.map((row) => {
            // Indian side of the entry for this book.
            const side = drCr(row.type === "CR" ? 1 : -1, kind);
            return (
              <Stack
                key={row.id}
                // A click on the row edits the entry, as on the book's page.
                data-entry-row
                tabIndex={0}
                aria-label={`Entry ${row.serial}, ${currency(row.amount).trim()}`}
                direction="row"
                spacing={1.25}
                alignItems="center"
                sx={{
                  px: { xs: 2, sm: 2.5 },
                  py: 1,
                  "& + &": { borderTop: "1px solid #F0F0F2" },
                  "&:hover": { bgcolor: "#F4F4F5" },
                }}
              >
                <Box
                  sx={{
                    width: 30,
                    flexShrink: 0,
                    fontSize: 11,
                    fontWeight: 800,
                    textAlign: "center",
                    py: 0.25,
                    borderRadius: 1,
                    color: row.type === "CR" ? "success.main" : "error.main",
                    bgcolor: row.type === "CR" ? "success.light" : "error.light",
                  }}
                >
                  {side}
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    {row.secondaryBook ? (
                      <TransactionDetail viewer={book} transaction={row} />
                    ) : (
                      row.particular || "Entry #" + row.serial
                    )}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    {fireDateString(row.date)}
                    {row.secondaryBook && row.particular ? " · " + row.particular : ""}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                      color: row.type === "CR" ? "success.main" : "error.main",
                    }}
                  >
                    {currency(row.amount)}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: "text.secondary", whiteSpace: "nowrap" }}>
                    Bal {money(row.nextBalance, kind)}
                  </Typography>
                </Box>
                <Box sx={{ flexShrink: 0, mr: -1 }}>
                  <EntryActions entry={row} />
                </Box>
              </Stack>
            );
          })
        )}
      </Box>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: 1, borderColor: "divider", bgcolor: "#FAFAFA" }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1, display: { xs: "none", sm: "block" } }}>
          {entries.length} {entries.length === 1 ? "entry" : "entries"} in FY {fy.name}
        </Typography>
        <Button
          component={Link}
          href={href}
          onClick={onClose}
          variant="outlined"
          size="small"
          endIcon={<ArrowForward />}
          sx={{ height: 40, flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap" }}
        >
          Full statement
        </Button>
        {book.locked ? null : <NewEntryButton bookId={book.id} sx={{ flex: { xs: 1, sm: "none" } }} />}
      </Stack>
    </>
  );
}

function GroupPreview({
  id,
  onBack,
  onClose,
  onOpen,
}: {
  id: string;
  onBack?: () => void;
  onClose: () => void;
  onOpen: (target: PreviewTarget) => void;
}) {
  const fy = useFYWatch();
  const group = fy.groups.find((g) => g.id === id) as Group | undefined;
  const many = useManyBooksDialog();

  if (!group) {
    return (
      <Box sx={{ p: 4, textAlign: "center" }}>
        <Typography color="text.secondary">This group is not in the year.</Typography>
      </Box>
    );
  }

  const kind = group.type === "Account" ? "account" : "ledger";
  const items = groupsThenBooks(group.watch ?? []);
  const sectionHref = `/company/${fy.id}/${kind === "account" ? "accounts" : "ledgers"}`;

  return (
    <>
      <Header
        eyebrow={"Group · " + (kind === "account" ? "Balance Sheet" : "Capital A/c")}
        title={group.name}
        balance={group.balance}
        label={money(group.balance, kind)}
        onClose={onClose}
        onBack={onBack}
        actions={
          <>
            <GroupToolbar group={group} />
            {fy.locked ? null : (
              <ShortcutIconButton size="small" title={`Create many ${kind === "account" ? "accounts" : "ledgers"} here`} onClick={() => many.open(group.id)}>
                <PlaylistAddOutlined fontSize="inherit" />
              </ShortcutIconButton>
            )}
            {many.content}
          </>
        }
      />
      <Box sx={{ overflowY: "auto", flex: 1 }}>
        {items.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 5, textAlign: "center" }}>
            Nothing in this group yet.
          </Typography>
        ) : (
          items.map((item) => {
            const isGroup = item.recordType === "group";
            return (
              <Stack
                key={item.id}
                direction="row"
                alignItems="center"
                sx={{
                  pr: isGroup ? 0 : { xs: 1, sm: 1.5 },
                  "&:hover": { bgcolor: "#F4F4F5" },
                  "& + &": { borderTop: "1px solid #F0F0F2" },
                }}
              >
              <ButtonBase
                onClick={() =>
                  onOpen(
                    isGroup
                      ? { type: "group", id: item.id }
                      : {
                          type: "book",
                          id: item.id,
                          recordType: item.recordType as "account-book" | "ledger-book",
                        }
                  )
                }
                sx={{
                  display: "flex",
                  flex: 1,
                  minWidth: 0,
                  gap: 1.25,
                  px: { xs: 2, sm: 2.5 },
                  py: 1,
                  textAlign: "left",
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
                    bgcolor: "#F4F4F5",
                    color: "text.primary",
                  }}
                >
                  {isGroup ? <FolderOutlined sx={{ fontSize: 17 }} /> : item.name?.[0]?.toUpperCase()}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>
                    {item.name}
                  </Typography>
                  <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                    {isGroup ? "Sub-group" : kind === "account" ? "Account" : "Ledger"}
                  </Typography>
                </Box>
                <Typography
                  sx={{ fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", color: balanceColor(item.balance) }}
                >
                  {money(item.balance, kind)}
                </Typography>
              </ButtonBase>
              {isGroup ? null : <BookQuickMenu kind={kind} id={item.id} />}
              </Stack>
            );
          })
        )}
      </Box>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: 1, borderColor: "divider", bgcolor: "#FAFAFA" }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          Tap a book for its last 10 entries
        </Typography>
        <Button
          component={Link}
          href={sectionHref}
          onClick={onClose}
          variant="contained"
          size="small"
          endIcon={<ArrowForward />}
        >
          All {kind === "account" ? "accounts" : "ledgers"}
        </Button>
      </Stack>
    </>
  );
}

