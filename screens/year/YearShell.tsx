"use client";

import { MonthlyReminders } from "@/core/pwa/MonthlyReminders";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { DownloadReport, ShortcutLinkButton } from "@/components/";
import { Monogram } from "@/components/Monogram";
import {
  DashboardLayout,
  DashboardNavItem,
  useCompanyWatch,
  useCreateAccountModal,
  useCreateGroupModal,
  useCreateLedgerModal,
  useFYWatch,
} from "@/core";
import { UndoDeleteProvider } from "@/core/voucher/UndoDelete";
import { YearProvider, useYearContext } from "@/core/year";
import { SearchPalette } from "@/core/search/SearchPalette";
import { useManyBooksDialog } from "@/core/book/useManyBooksDialog";
import { KeyboardProvider, useKeyboard } from "@/core/keyboard/KeyboardProvider";
import { useCompanySearchItems, useQuickEntryItems } from "@/core/search/companySearch";
import { AccountBalanceWalletOutlined, AccountTreeOutlined, PlaylistAddOutlined, ArrowBack, KeyboardArrowDown, LibraryAddOutlined, LockOutlined, MenuBookOutlined } from "@mui/icons-material";
import { SkeletonFor } from "@/components/Skeletons";
import { Button, ListItemIcon, ListItemText, MenuItem, Skeleton } from "@mui/material";
import { Box, Kbd, Menu, Stack, Typography } from "@/components/ui";
import { YEAR_PAGES } from "@/core/layout/yearPages";
import { barButton, tokens } from "@/core/theme/theme";
import Link from "@/core/navigation/Link";
import { usePathname } from "@/core/navigation/address";
import { readPlace, type Section } from "@/core/navigation/place";
import { hasStarted, Waiting } from "@/core/navigation/starting";
import React, { useEffect, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { saveLastYear } from "@/core/company/lastYear";

/** The menu's line for the open page; a book belongs to its list. */
function useSection(): Section {
  const place = readPlace(usePathname());
  if (place.page === "book") return place.kind === "account" ? "accounts" : "ledgers";
  if (place.page !== "year") return "statements";
  return place.section === "transfers" ? "accounts" : place.section;
}

/** The books and groups that can be made here; "New entry" has a button of its own. */
function NewMenu({
  openAccount,
  openLedger,
  openGroup,
  openMany,
  openAccounts,
}: {
  openAccount: () => void;
  openLedger: () => void;
  openGroup: () => void;
  openMany: () => void;
  openAccounts: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useHotkeys("shift+a", (e) => (e.preventDefault(), openAccount()));
  useHotkeys("shift+l", (e) => (e.preventDefault(), openLedger()));
  useHotkeys("shift+g", (e) => (e.preventDefault(), openGroup()));
  useHotkeys("shift+b", (e) => (e.preventDefault(), openAccounts()));
  useHotkeys("shift+m", (e) => (e.preventDefault(), openMany()));

  const items = [
    { label: "Account", hint: "Cash, bank, FD", icon: <AccountBalanceWalletOutlined />, kbd: "Shift + A", run: openAccount },
    { label: "Ledger", hint: "Party, expense, income", icon: <MenuBookOutlined />, kbd: "Shift + L", run: openLedger },
    { label: "Group", hint: "Organise books", icon: <AccountTreeOutlined />, kbd: "Shift + G", run: openGroup },
    { label: "Many accounts", hint: "With their opening balances", icon: <PlaylistAddOutlined />, kbd: "Shift + B", run: openAccounts },
    { label: "Many ledgers", hint: "Group and name on each line", icon: <PlaylistAddOutlined />, kbd: "Shift + M", run: openMany },
  ];

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        aria-label="New book"
        startIcon={<LibraryAddOutlined />}
        endIcon={<KeyboardArrowDown />}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ ...barButton, "& .MuiButton-endIcon": { display: { xs: "none", sm: "inherit" } } }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          New book
        </Box>
      </Button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 270 } } }}
      >
        {items.map((item) => (
          <MenuItem
            key={item.label}
            onClick={() => {
              setAnchor(null);
              item.run();
            }}
            sx={{ py: 1 }}
          >
            <Monogram size={36} sx={{ mr: 1.5, "& svg": { fontSize: 20 } }}>
              {item.icon}
            </Monogram>
            <ListItemText
              primary={item.label}
              secondary={item.hint}
              primaryTypographyProps={{ fontWeight: 600, fontSize: 15 }}
              secondaryTypographyProps={{ fontSize: 13 }}
            />
            <KeyboardOnly><Box component="span" sx={{ ml: 2 }}><Kbd>{item.kbd}</Kbd></Box></KeyboardOnly>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/** Whose books are open, and of which year. The year is never cut off. */
function CompanyLine() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  return (
    <Box component="span" title={`${company?.name}, ${fy.name}${fy.locked ? ", locked" : ""}`} sx={{ display: "flex", alignItems: "center" }}>
      <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{company?.name}</Box>
      <Box component="span" sx={{ flexShrink: 0, whiteSpace: "pre" }}>, {fy.name}</Box>
      {fy.locked ? <LockOutlined aria-label="Locked" sx={{ flexShrink: 0, ml: 0.5, fontSize: 14, color: "warning.main" }} /> : null}
    </Box>
  );
}

export const CompanyToolbar: React.FC = () => {
  const fy = useFYWatch();
  const { open: openAccount, content: accountModal } = useCreateAccountModal();
  const { open: openLedger, content: ledgerModal } = useCreateLedgerModal();
  const { open: openGroup, content: groupModal } = useCreateGroupModal();
  const { open: openManyFor, openAccounts: openAccountsFor, content: manyModal } = useManyBooksDialog();
  const openMany = () => openManyFor();
  const openAccounts = () => openAccountsFor();
  const { requestVouchers } = useYearContext();
  // On a phone the actions of the open book have this place.
  const onBook = readPlace(usePathname()).page === "book";
  const getQueryItems = useQuickEntryItems();
  const getItems = useCompanySearchItems({
    newAccount: openAccount,
    newLedger: openLedger,
    newGroup: openGroup,
    newMany: openMany,
    newAccounts: openAccounts,
  });
  return (
    <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={{ xs: 0.5, sm: 1 }} sx={{ flex: 1, minWidth: 0 }}>
      {accountModal}
      {ledgerModal}
      {groupModal}
      {manyModal}
      <SearchPalette getItems={getItems} getQueryItems={getQueryItems} onOpen={requestVouchers} />
      <DownloadReport />
      {fy.locked ? null : (
        <Box sx={{ display: { xs: onBook ? "none" : "block", md: "block" } }}>
          <NewMenu openAccount={openAccount} openLedger={openLedger} openGroup={openGroup} openMany={openMany} openAccounts={openAccounts} />
        </Box>
      )}
    </Stack>
  );
};

function useCompanyNav(fyId: string): DashboardNavItem[] {
  const base = "/company/" + fyId;
  const section = useSection();

  return YEAR_PAGES.map((page, index) => ({
    label: page.label,
    href: base + page.path,
    icon: page.icon,
    active: section === page.section,
    shortcut: `shift+${index + 1}`,
    desktopOnly: index > 4,
  }));
}

function ReadyCompanyLayout({ children }: { children: React.ReactNode }) {
  const fy = useFYWatch();
  const nav = useCompanyNav(fy.id);
  const keyboard = useKeyboard();
  useEffect(() => saveLastYear(fy.id), [fy.id]);
  return (
    <DashboardLayout
      nav={nav}
      company={<CompanyLine />}
      primaryToolbar={<CompanyToolbar />}
      newEntry={keyboard?.canAddEntry ? () => keyboard.openEntry() : undefined}
    >
      {children}
    </DashboardLayout>
  );
}

/** Same shell as a ready year, so opening books never flashes a blank page. */
function LoadingCompanyLayout({ fyId }: { fyId: string }) {
  const nav = useCompanyNav(fyId);
  const path = usePathname();
  return (
    <DashboardLayout nav={nav} company={<Skeleton width={110} height={14} sx={{ bgcolor: tokens.softOver }} />}>
      <SkeletonFor path={path} />
    </DashboardLayout>
  );
}

/**
 * Books kept on this device are here in a moment, and the frame of the start
 * stands until then. Only books that take longer get the menu to look at.
 */
function LoadingYear({ fyId }: { fyId: string }) {
  const [long, setLong] = useState(hasStarted);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), 600);
    return () => clearTimeout(timer);
  }, []);
  return long ? <LoadingCompanyLayout fyId={fyId} /> : <Waiting />;
}

function YearShellBody({ children, fyId }: { children: React.ReactNode; fyId: string }) {
  const { status } = useYearContext();

  if (status === "ready") {
    return (
      <UndoDeleteProvider>
        <KeyboardProvider>
          <MonthlyReminders />
          <ReadyCompanyLayout>{children}</ReadyCompanyLayout>
        </KeyboardProvider>
      </UndoDeleteProvider>
    );
  }
  if (status === "loading") {
    return <LoadingYear fyId={fyId} />;
  }

  const unread = status === "error";
  return (
    <DashboardLayout
      primaryToolbar={
        <ShortcutLinkButton href={"/"} shortcut={"ctrl+q"} size="small" startIcon={<ArrowBack />}>
          Companies
        </ShortcutLinkButton>
      }
    >
      <Stack
        alignItems="center"
        justifyContent="center"
        spacing={1.5}
        sx={{ minHeight: "60vh", px: 3, textAlign: "center" }}
      >
        <Typography variant="h5">{unread ? "These books could not be read" : "These books are not available"}</Typography>
        <Typography color="text.secondary">
          {unread
            ? "They are not on this device yet, and the server did not answer. Check the internet: they open by themselves as soon as it is back."
            : "This financial year is missing, or it belongs to another account."}
        </Typography>
        <Button component={Link} href="/" variant="contained">
          Back to companies
        </Button>
      </Stack>
    </DashboardLayout>
  );
}

/** The frame around every page of a year, with the year's books in it. */
export default function YearShell({ yearId, children }: { yearId: string; children: React.ReactNode }) {
  return (
    <YearProvider fyId={yearId}>
      <YearShellBody fyId={yearId}>{children}</YearShellBody>
    </YearProvider>
  );
}
