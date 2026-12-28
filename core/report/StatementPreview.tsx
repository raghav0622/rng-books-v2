"use client";
import { groupsThenBooks } from "../utils/sortOrder";

import { currency, fireDateString } from "@/schema-utils";
import { ArrowBack, ArrowForward, FolderOutlined } from "@mui/icons-material";
import { Button, CircularProgress } from "@mui/material";
import { Box, ButtonBase, CloseButton, Dialog, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { IconToolbar } from "@/components/IconToolbar";
import { Monogram } from "@/components/Monogram";
import { framed } from "@/core/theme/theme";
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
import { useManyBooksDialog } from "../book/useManyBooksDialog";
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
  icon,
  title,
  about,
  balance,
  label,
  onClose,
  onBack,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  about: string;
  balance: number;
  label: string;
  onClose: () => void;
  onBack?: () => void;
  /** What can be done with it (lock, edit, delete): beside the name, or behind ⋮ on phones. */
  actions?: ReactNode;
}) {
  const phone = usePhoneLayout();
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1.25}
      sx={{ px: { xs: 1.5, sm: 2 }, pt: { xs: 2.25, sm: 1.75 }, pb: 1.5, borderBottom: 1, borderColor: "divider" }}
    >
      {onBack ? (
        <Tip title="Back">
          <IconButton aria-label="Back" onClick={onBack} sx={[framed, { width: 38, height: 38 }]}>
            <ArrowBack fontSize="small" />
          </IconButton>
        </Tip>
      ) : (
        <Monogram name={title} size={40}>{icon}</Monogram>
      )}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography component="h2" title={title} sx={{ fontWeight: 700, fontSize: { xs: 16.5, sm: 18 }, letterSpacing: "-0.015em", lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
          {title}
        </Typography>
        <Stack direction="row" flexWrap="wrap" alignItems="baseline" columnGap={1}>
          <Typography sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.4, whiteSpace: "nowrap", color: balanceColor(balance) }}>{label}</Typography>
          <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>{about}</Typography>
        </Stack>
      </Box>
      {actions ? phone ? <ToolbarMenu label="More" sx={{ width: 36, height: 36 }}>{actions}</ToolbarMenu> : <IconToolbar size={30}>{actions}</IconToolbar> : null}
      <CloseButton inRow onClick={onClose} />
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
        <Typography variant="body2" color="text.secondary">This book is not in the year.</Typography>
      </Box>
    );
  }

  const entries = book.transactions as BookEntry[];
  const last = entries.slice(-10).reverse();
  const href = `/company/${fy.id}/${kind}/${book.id}`;

  return (
    <>
      <Header
        title={book.name}
        about={(kind === "account" ? "Account" : "Ledger") + ", last 10 entries"}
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
                  "& + &": { borderTop: "1px solid #F0EDE7" },
                  "&:hover": { bgcolor: "#F5F3EF" },
                }}
              >
                <Box
                  sx={{
                    width: 30,
                    flexShrink: 0,
                    fontSize: 11.5,
                    fontWeight: 700,
                    textAlign: "center",
                    py: "3px",
                    borderRadius: "6px",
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
                      fontWeight: 700,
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
        sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: 1, borderColor: "divider", bgcolor: "#FAF9F7" }}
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
          sx={{ minHeight: 40, flex: { xs: 1, sm: "none" }, whiteSpace: "nowrap" }}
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
        <Typography variant="body2" color="text.secondary">This group is not in the year.</Typography>
      </Box>
    );
  }

  const kind = group.type === "Account" ? "account" : "ledger";
  const items = groupsThenBooks(group.watch ?? []);
  const sectionHref = `/company/${fy.id}/${kind === "account" ? "accounts" : "ledgers"}`;

  return (
    <>
      <Header
        icon={<FolderOutlined />}
        title={group.name}
        about={"Group in " + (kind === "account" ? "Balance Sheet" : "Capital A/c")}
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
                  "&:hover": { bgcolor: "#F5F3EF" },
                  "& + &": { borderTop: "1px solid #F0EDE7" },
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
                <Monogram size={32} name={item.name}>{isGroup ? <FolderOutlined sx={{ fontSize: 18 }} /> : undefined}</Monogram>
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
        sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: 1, borderColor: "divider", bgcolor: "#FAF9F7" }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          Tap a book for its last 10 entries
        </Typography>
        <Button
          component={Link}
          href={sectionHref}
          onClick={onClose}
          variant="outlined"
          size="small"
          endIcon={<ArrowForward />}
        >
          All {kind === "account" ? "accounts" : "ledgers"}
        </Button>
      </Stack>
    </>
  );
}

