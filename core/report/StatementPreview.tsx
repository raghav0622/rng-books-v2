"use client";

import { IconToolbar } from "@/components/IconToolbar";
import { usePhoneLayout } from "@/components/LongList";
import { ShortcutIconButton } from "@/components/ShortcutIconButton";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { Amount, Box, CloseButton, Dialog, IconButton, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import { heading } from "@/core/theme/theme";
import { ArrowBack, ArrowForward, PlaylistAddOutlined } from "@mui/icons-material";
import { Button, CircularProgress } from "@mui/material";
import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AccountBook } from "../account/_schema";
import { AccountToolbar } from "../book/AccountToolbar";
import { BookCard, DOTS } from "../book/BookCard";
import { EntryLine, useOtherOf } from "../book/EntryLine";
import { type BookNode, GroupInside, type GroupNode, wideOf } from "../book/GroupInside";
import { LedgerToolbar } from "../book/LedgerToolbar";
import { type BookInfo, booksBlocks, booksTableRows } from "../book/bookTableRows";
import { useManyBooksDialog } from "../book/useManyBooksDialog";
import { BlockHead, ChipText, chip, chipWords, chips, inColour } from "../group/Block";
import type { Group } from "../group/_schema";
import { bookColour } from "../group/colours";
import { GroupToolbar } from "../group/components/GroupToolbar";
import { useGroupColours } from "../group/useColours";
import { useRoom } from "../group/Wall";
import type { LedgerBook } from "../ledger/_schema";
import { useFYWatch } from "../state";
import { type BookKind, balanceColor, drCr, kindOfRecord } from "../utils/drcr";
import type { BookEntry } from "../voucher/_schema";
import { EntryActions } from "../voucher/components/EntryActions";
import { NewEntryButton } from "../voucher/components/NewEntryButton";
import { useBookEntries } from "../year/hooks";
import type { StatementItem } from "./statementGroups";

export type PreviewTarget =
  | { type: "book"; id: string; recordType: "account-book" | "ledger-book" }
  | { type: "group"; id: string };

const PreviewContext = createContext<((target: PreviewTarget) => void) | null>(null);

/** Returns the opener when a preview provider is mounted, else null. */
export const useStatementPreview = () => useContext(PreviewContext);

/** For a press on a book or a group of a statement. Shift + click opens the book itself instead of the preview. */
export function useOpenItem() {
  const fy = useFYWatch();
  const openPreview = useStatementPreview();
  const router = useRouter();
  return ({ id, recordType }: StatementItem, event: { shiftKey: boolean }) => {
    if (recordType === "group") return openPreview?.({ type: "group", id });
    if (event.shiftKey || !openPreview) router.push(`/company/${fy.id}/${recordType === "account-book" ? "account" : "ledger"}/${id}`);
    else openPreview({ type: "book", id, recordType });
  };
}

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
        PaperProps={{ sx: { height: "100%" } }}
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

/** Its name, what it comes to and what can be done with it, on the colour of its group as on its page. */
function Head({ name, about, balance, kind, actions, onBack, onClose }: { name: string; about: ReactNode; balance: number; kind: BookKind; actions: ReactNode; onBack?: () => void; onClose: () => void }) {
  const phone = usePhoneLayout();
  const light = { bgcolor: "rgba(255,255,255,.6)", "&:hover": { bgcolor: "#fff" } } as const;
  return (
    <Box sx={{ flexShrink: 0, px: { xs: 1.5, sm: 2 }, pt: { xs: 2.25, sm: 1.5 }, pb: 1.25 }}>
      <Stack direction="row" alignItems="flex-start" gap={0.75}>
        {onBack ? (
          <Tip title="Back">
            <IconButton aria-label="Back" onClick={onBack} sx={{ width: 34, height: 34, flexShrink: 0, ...light }}>
              <ArrowBack sx={{ fontSize: 19 }} />
            </IconButton>
          </Tip>
        ) : null}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" title={name} sx={{ ...heading, fontSize: 21, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
            {name}
          </Typography>
          <Typography noWrap sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary" }}>{about}</Typography>
        </Box>
        {phone ? <ToolbarMenu label="More" sx={{ width: 34, height: 34, ...light }}>{actions}</ToolbarMenu> : <IconToolbar size={30}>{actions}</IconToolbar>}
        <CloseButton inRow onClick={onClose} sx={light} />
      </Stack>
      <Typography component="p" noWrap sx={{ mt: 0.5, fontWeight: 750, fontStretch: "78%", fontSize: 34, lineHeight: 1.05, letterSpacing: "-0.015em", color: balance ? balanceColor(balance) : "text.secondary", "& .drcr": { fontSize: "0.5em" }, "& .paise": { fontSize: "0.62em" } }}>
        <Amount value={balance} dc={drCr(balance, kind)} rupee />
      </Typography>
    </Box>
  );
}

/** At the foot of the drawer: where to go on from here. */
const Foot = ({ children }: { children: ReactNode }) => (
  <Stack direction="row" gap={1} sx={{ flexShrink: 0, px: { xs: 1.5, sm: 2 }, pt: 1, pb: { xs: "calc(10px + env(safe-area-inset-bottom))", sm: 1.5 }, bgcolor: "background.paper", "&& > *": { flex: 1, height: 48, minHeight: 48, whiteSpace: "nowrap" } }}>
    {children}
  </Stack>
);

const Gone = ({ children }: { children: ReactNode }) => <Typography color="text.secondary" sx={{ p: 4, textAlign: "center" }}>{children}</Typography>;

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

function BookPreview({ target, onBack, onClose }: { target: Extract<PreviewTarget, { type: "book" }>; onBack?: () => void; onClose: () => void }) {
  const { book, loading, fy } = useBookEntries(target.id);
  const colours = useGroupColours();
  const otherOf = useOtherOf(target.id);
  const kind = kindOfRecord(target.recordType);
  if (!book || !fy) return <Gone>This book is not in the year.</Gone>;

  const entries = book.transactions as BookEntry[];
  const last = entries.slice(-10).reverse();
  const place = fy.groups.find((group) => group.id === book.group)?.name ?? (kind === "account" ? "Account" : "Ledger");

  return (
    <Stack style={inColour(bookColour(book, colours))} sx={{ height: "100%", minHeight: 0, bgcolor: "var(--c)" }}>
      <Head
        name={book.name}
        about={place}
        balance={book.balance}
        kind={kind}
        onClose={onClose}
        onBack={onBack}
        actions={kind === "account" ? <AccountToolbar account={book as AccountBook} /> : <LedgerToolbar ledger={book as LedgerBook} />}
      />
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 1, sm: 1.5 }, py: 0.75, borderRadius: "20px 20px 0 0", bgcolor: "background.paper" }}>
        {loading && entries.length === 0 ? (
          <Stack alignItems="center" sx={{ py: 5 }}>
            <CircularProgress size={22} sx={{ color: "text.primary" }} />
          </Stack>
        ) : last.length === 0 ? (
          <Gone>No entries in this book yet.</Gone>
        ) : (
          <>
            <Typography sx={{ px: 0.5, pb: 0.25, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>
              {entries.length > last.length ? `Last ${last.length} of ${entries.length} entries` : entries.length === 1 ? "1 entry" : `${entries.length} entries`}
            </Typography>
            <Box>
              {last.map((row) => (
                <EntryLine key={row.id} row={row} kind={kind} other={otherOf(row)}>
                  <EntryActions entry={row} />
                </EntryLine>
              ))}
            </Box>
          </>
        )}
      </Box>
      <Foot>
        <Button component={Link} href={`/company/${fy.id}/${kind}/${book.id}`} onClick={onClose} variant="outlined" endIcon={<ArrowForward />}>
          Full statement
        </Button>
        {book.locked ? null : <NewEntryButton bookId={book.id} />}
      </Foot>
    </Stack>
  );
}

function GroupPreview({ id, onBack, onClose, onOpen }: { id: string; onBack?: () => void; onClose: () => void; onOpen: (target: PreviewTarget) => void }) {
  const fy = useFYWatch();
  const phone = usePhoneLayout();
  const colours = useGroupColours();
  const many = useManyBooksDialog();
  const { ref, width } = useRoom();
  const group = fy.groups.find((one) => one.id === id) as Group | undefined;
  const kind: BookKind = group?.type === "Account" ? "account" : "ledger";
  const books = kind === "account" ? fy.accounts : fy.ledgers;
  const { inside, empty } = useMemo(() => {
    const rows = group ? booksTableRows([group], new Map<string, BookInfo>(books.map((book) => [book.id, book])), { sort: { key: "name", dir: "asc" } }) : [];
    const { groups, empty } = booksBlocks(rows);
    return { inside: groups[0] ? wideOf(groups[0] as GroupNode, { kind, cardEnd: phone ? DOTS : 0 }) : null, empty: empty.filter((one) => one.id !== id) };
  }, [group, books, kind, phone, id]);
  if (!group) return <Gone>This group is not in the year.</Gone>;

  const count = inside?.node.books ?? 0;
  const openGroup = (one: string) => onOpen({ type: "group", id: one });
  return (
    <Stack style={inColour(colours.get(group.id))} sx={{ height: "100%", minHeight: 0, bgcolor: "var(--c)" }}>
      <Head
        name={group.name}
        about={`${kind === "account" ? "Balance Sheet" : "Capital A/c"}, ${count} ${count === 1 ? "book" : "books"}`}
        balance={group.balance}
        kind={kind}
        onClose={onClose}
        onBack={onBack}
        actions={
          <>
            <GroupToolbar group={group} />
            {fy.locked ? null : (
              <ShortcutIconButton size="small" title={`Create many ${kind === "account" ? "accounts" : "ledgers"} here`} onClick={() => (kind === "account" ? many.openAccounts : many.open)(group.id)}>
                <PlaylistAddOutlined fontSize="inherit" />
              </ShortcutIconButton>
            )}
            {many.content}
          </>
        }
      />
      <Box sx={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", px: { xs: 1.25, sm: 1.75 }, pb: 1.25 }}>
        <Box ref={ref}>
          {inside ? (
            <GroupInside
              of={inside}
              width={width}
              head={(node) => <BlockHead inner name={node.name} value={node.balance} dc={node.balance ? drCr(node.balance, kind) : undefined} onClick={() => openGroup(node.id)} />}
              card={(book: BookNode) => <BookCard key={book.id} kind={kind} id={book.id} name={book.name} balance={book.balance} />}
            />
          ) : (
            <Gone>No book in this group yet.</Gone>
          )}
          {empty.length ? (
            <Box sx={{ ...chips, mt: "3px" }}>
              {empty.map((one) => (
                <Box key={one.id} component="button" type="button" onClick={() => openGroup(one.id)} sx={{ ...chip, ...chipWords, border: 0, font: "inherit", cursor: "pointer" }}>
                  <ChipText name={one.name} note="No books" />
                </Box>
              ))}
            </Box>
          ) : null}
        </Box>
      </Box>
      <Box sx={{ flexGrow: 1, borderRadius: "20px 20px 0 0", bgcolor: "background.paper" }} />
      <Foot>
        <Button component={Link} href={`/company/${fy.id}/${kind === "account" ? "accounts" : "ledgers"}`} onClick={onClose} variant="outlined" endIcon={<ArrowForward />}>
          All {kind === "account" ? "accounts" : "ledgers"}
        </Button>
      </Foot>
    </Stack>
  );
}
