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
import { NewEntryButton } from "@/core/voucher/components/NewEntryButton";
import { useCompanySearchItems, useQuickEntryItems } from "@/core/search/companySearch";
import {
  AccountBalanceWalletOutlined,
  AccountTreeOutlined,
  PlaylistAddOutlined,
  Add,
  ArrowBack,
  CalculateOutlined,
  CalendarMonthOutlined,
  FactCheckOutlined,
  BalanceOutlined,
  KeyboardArrowDown,
  LockOutlined,
  MenuBookOutlined,
  PostAddOutlined,
  ReceiptLongOutlined,
  SwapHoriz,
} from "@mui/icons-material";
import { PageSkeleton } from "@/components/Skeletons";
import { Button, ListItemIcon, ListItemText, MenuItem, Skeleton } from "@mui/material";
import { Box, ButtonBase, Kbd, Menu, Stack, Typography } from "@/components/ui";
import { barButton, barHeight, tokens } from "@/core/theme/theme";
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

/** What can be made here. Entry is first: this button stays in view when the page is scrolled. */
function NewMenu({
  openAccount,
  openLedger,
  openGroup,
  openMany,
}: {
  openAccount: () => void;
  openLedger: () => void;
  openGroup: () => void;
  openMany: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useHotkeys("shift+a", (e) => (e.preventDefault(), openAccount()));
  useHotkeys("shift+l", (e) => (e.preventDefault(), openLedger()));
  useHotkeys("shift+g", (e) => (e.preventDefault(), openGroup()));
  useHotkeys("shift+m", (e) => (e.preventDefault(), openMany()));

  const openEntry = useKeyboard()?.openEntry;
  const items = [
    { label: "Entry", hint: "Payment, receipt, transfer", icon: <PostAddOutlined />, kbd: "N", run: () => openEntry?.() },
    { label: "Account", hint: "Cash, bank, FD", icon: <AccountBalanceWalletOutlined />, kbd: "Shift + A", run: openAccount },
    { label: "Ledger", hint: "Party, expense, income", icon: <MenuBookOutlined />, kbd: "Shift + L", run: openLedger },
    { label: "Group", hint: "Organise books", icon: <AccountTreeOutlined />, kbd: "Shift + G", run: openGroup },
    { label: "Many ledgers", hint: "A whole list in one group", icon: <PlaylistAddOutlined />, kbd: "Shift + M", run: openMany },
  ];

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        aria-label="New"
        startIcon={<Add />}
        endIcon={<KeyboardArrowDown />}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ ...barButton, "& .MuiButton-endIcon": { display: { xs: "none", sm: "inherit" }, color: "text.secondary" } }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          New
        </Box>
      </Button>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 260, py: 0.5 } } }}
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
            <Monogram size={34} sx={{ mr: 1.5, "& svg": { fontSize: 19 } }}>
              {item.icon}
            </Monogram>
            <ListItemText
              primary={item.label}
              secondary={item.hint}
              primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
              secondaryTypographyProps={{ fontSize: 12 }}
            />
            <KeyboardOnly><Box component="span" sx={{ ml: 2 }}><Kbd>{item.kbd}</Kbd></Box></KeyboardOnly>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function CompanyCardDark() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  return (
    <ButtonBase
      component={Link}
      href="/"
      sx={{
        width: "100%",
        display: "block",
        textAlign: "left",
        p: 1.25,
        borderRadius: "10px",
        bgcolor: "#fff",
        border: "1px solid #E6E2DA",
        boxShadow: "0 1px 2px rgba(52,40,20,.05)",
        transition: "border-color .15s",
        "&:hover": { borderColor: tokens.edgeStrong },
        "&:hover .switch": { opacity: 1 },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Monogram name={company?.name} size={38} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography noWrap sx={{ fontWeight: 600, fontSize: 14 }}>
            {company?.name}
          </Typography>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography sx={{ color: "text.secondary", fontSize: 12.5 }}>
              FY {fy?.name}
            </Typography>
            {fy.locked ? (
              <LockOutlined sx={{ fontSize: 13, color: "secondary.main" }} />
            ) : null}
          </Stack>
        </Box>
        <SwapHoriz
          className="switch"
          sx={{ color: "#756C5F", fontSize: 18, opacity: 0.5, transition: "opacity .15s" }}
        />
      </Stack>
    </ButtonBase>
  );
}

function MobileCompanyTitle() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  return (
    <Box sx={{ minWidth: 0, lineHeight: 1.15 }}>
      <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: 14.5, sm: 15 }, letterSpacing: "-0.01em", maxWidth: { xs: 140, sm: 220 } }}>
        {company?.name}
      </Typography>
      <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
        FY {fy?.name}
        {fy.locked ? " · Locked" : ""}
      </Typography>
    </Box>
  );
}

export const CompanyToolbar: React.FC = () => {
  const fy = useFYWatch();
  const { open: openAccount, content: accountModal } = useCreateAccountModal();
  const { open: openLedger, content: ledgerModal } = useCreateLedgerModal();
  const { open: openGroup, content: groupModal } = useCreateGroupModal();
  const { open: openManyFor, content: manyModal } = useManyBooksDialog();
  const openMany = () => openManyFor();
  const { requestVouchers } = useYearContext();
  const getQueryItems = useQuickEntryItems();
  const getItems = useCompanySearchItems({
    newAccount: openAccount,
    newLedger: openLedger,
    newGroup: openGroup,
    newMany: openMany,
  });
  return (
    <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1} sx={{ flex: 1, minWidth: 0 }}>
      {accountModal}
      {ledgerModal}
      {groupModal}
      {manyModal}
      <SearchPalette getItems={getItems} getQueryItems={getQueryItems} onOpen={requestVouchers} />
      <ShortcutLinkButton
        href="/"
        shortcut="ctrl+q"
        size="small"
        startIcon={<ArrowBack />}
        sx={{ ...barHeight, display: { xs: "none", lg: "inline-flex" }, color: "text.secondary" }}
      >
        Companies
      </ShortcutLinkButton>
      <DownloadReport />
      {fy.locked ? null : (
        <NewMenu openAccount={openAccount} openLedger={openLedger} openGroup={openGroup} openMany={openMany} />
      )}
      {/* Phones have it beside the page's title. */}
      <NewEntryButton sx={{ ...barHeight, display: { xs: "none", md: "inline-flex" } }} />
    </Stack>
  );
};

function useCompanyNav(fyId: string): DashboardNavItem[] {
  const base = "/company/" + fyId;
  const section = useSection();

  return [
    { label: "Statements", href: base, icon: <BalanceOutlined />, active: section === "statements", shortcut: "shift+1" },
    { label: "Accounts", href: base + "/accounts", icon: <AccountBalanceWalletOutlined />, active: section === "accounts", shortcut: "shift+2" },
    { label: "Ledgers", href: base + "/ledgers", icon: <MenuBookOutlined />, active: section === "ledgers", shortcut: "shift+3" },
    { label: "Groups", href: base + "/groups", icon: <AccountTreeOutlined />, active: section === "groups", shortcut: "shift+4" },
    { label: "Entries", href: base + "/transactions", icon: <ReceiptLongOutlined />, active: section === "transactions", shortcut: "shift+5" },
    { label: "Monthly", href: base + "/monthly", icon: <CalendarMonthOutlined />, active: section === "monthly", shortcut: "shift+6", desktopOnly: true },
    { label: "Check books", href: base + "/check", icon: <FactCheckOutlined />, active: section === "check", shortcut: "shift+7", desktopOnly: true },
    { label: "Calculators", href: base + "/calculators", icon: <CalculateOutlined />, active: section === "calculators", shortcut: "shift+8", desktopOnly: true },
  ];
}

function ReadyCompanyLayout({ children }: { children: React.ReactNode }) {
  const fy = useFYWatch();
  const nav = useCompanyNav(fy.id);
  useEffect(() => saveLastYear(fy.id), [fy.id]);
  return (
    <DashboardLayout
      nav={nav}
      sidebarHeader={<CompanyCardDark />}
      mobileTitle={<MobileCompanyTitle />}
      primaryToolbar={<CompanyToolbar />}
    >
      {children}
    </DashboardLayout>
  );
}

/** Same shell as a ready year, so opening books never flashes a blank page. */
function LoadingCompanyLayout({ fyId }: { fyId: string }) {
  const nav = useCompanyNav(fyId);
  return (
    <DashboardLayout
      nav={nav}
      sidebarHeader={
        <Box sx={{ p: 1.25, borderRadius: "10px", bgcolor: "#fff", border: "1px solid #E6E2DA" }}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Skeleton variant="rounded" width={38} height={38} sx={{ bgcolor: "#F5F3EF", borderRadius: 2.5 }} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width="70%" height={14} sx={{ bgcolor: "#F5F3EF" }} />
              <Skeleton width="40%" height={11} sx={{ bgcolor: "#F5F3EF" }} />
            </Box>
          </Stack>
        </Box>
      }
      mobileTitle={<Skeleton width={120} height={18} sx={{ bgcolor: "#ECE9E3" }} />}
    >
      <PageSkeleton />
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
