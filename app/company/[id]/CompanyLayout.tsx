"use client";

import { MonthlyReminders } from "@/core/pwa/MonthlyReminders";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { DownloadReport, ShortcutLinkButton } from "@/components/";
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
import { useManyBooksDialog } from "@/core/book/ManyBooksDialog";
import { KeyboardProvider, useKeyboard } from "@/core/keyboard/KeyboardProvider";
import { NewEntryButton } from "@/core/voucher/components/NewEntryButton";
import { useCompanySearchItems, useQuickEntryItems } from "@/core/search/companySearch";
import {
  AccountBalanceWalletOutlined,
  AccountTreeOutlined,
  PlaylistAddOutlined,
  Add,
  ArrowBack,
  CalendarMonthOutlined,
  FactCheckOutlined,
  InsightsOutlined,
  KeyboardArrowDown,
  LockOutlined,
  MenuBookOutlined,
  PostAddOutlined,
  ReceiptLongOutlined,
  SwapHoriz,
} from "@mui/icons-material";
import { PageSkeleton } from "@/components/Skeletons";
import {
  Box,
  Button,
  ButtonBase,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import Link from "@/core/navigation/Link";
import { usePathname } from "next/navigation";
import { useRouter } from "@/core/navigation/useRouter";
import React, { useEffect, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { saveLastYear } from "@/core/company/lastYear";

type Section = "statements" | "accounts" | "ledgers" | "groups" | "transactions" | "monthly" | "check";

function useSection(base: string): Section {
  const pathname = usePathname();
  return pathname.startsWith(base + "/account")
    ? "accounts"
    : pathname.startsWith(base + "/ledger")
      ? "ledgers"
      : pathname.startsWith(base + "/groups")
        ? "groups"
        : pathname.startsWith(base + "/transactions")
          ? "transactions"
          : pathname.startsWith(base + "/monthly")
            ? "monthly"
            : pathname.startsWith(base + "/check")
              ? "check"
              : "statements";
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <Box
      component="span"
      sx={{
        ml: 2,
        fontSize: 11,
        fontWeight: 700,
        color: "text.secondary",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        px: 0.75,
        py: 0.1,
        bgcolor: "background.default",
      }}
    >
      {children}
    </Box>
  );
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
        endIcon={<KeyboardArrowDown sx={{ display: { xs: "none", sm: "block" } }} />}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{
          height: 36,
          minWidth: 36,
          flexShrink: 0,
          px: { xs: 0, sm: 2 },
          "& .MuiButton-startIcon": { mx: { xs: 0, sm: undefined }, ml: { sm: -0.5 }, mr: { sm: 1 } },
        }}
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
            <ListItemIcon
              sx={{
                minWidth: 0,
                mr: 1.5,
                width: 34,
                height: 34,
                borderRadius: 2,
                display: "grid",
                placeItems: "center",
                bgcolor: "action.selected",
                color: "primary.main",
                "& svg": { fontSize: 19 },
              }}
            >
              {item.icon}
            </ListItemIcon>
            <ListItemText
              primary={item.label}
              secondary={item.hint}
              primaryTypographyProps={{ fontWeight: 700, fontSize: 14 }}
              secondaryTypographyProps={{ fontSize: 12 }}
            />
            <KeyboardOnly><Kbd>{item.kbd}</Kbd></KeyboardOnly>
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
        p: 1.5,
        borderRadius: 3,
        bgcolor: "#fff",
        border: "1px solid #E4E4E7",
        transition: "background-color .15s",
        "&:hover": { bgcolor: "#F4F4F5" },
        "&:hover .switch": { opacity: 1 },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
            fontWeight: 800,
            fontSize: 16,
            color: "#27272A",
            bgcolor: "#F4F4F5",
            flexShrink: 0,
          }}
        >
          {company?.name?.[0]?.toUpperCase()}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography noWrap sx={{ color: "#27272A", fontWeight: 700, fontSize: 14 }}>
            {company?.name}
          </Typography>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography sx={{ color: "#A1A1AA", fontWeight: 700, fontSize: 12 }}>
              FY {fy?.name}
            </Typography>
            {fy.locked ? (
              <LockOutlined sx={{ fontSize: 13, color: "#FCD34D" }} />
            ) : null}
          </Stack>
        </Box>
        <SwapHoriz
          className="switch"
          sx={{ color: "#71717A", fontSize: 18, opacity: 0.5, transition: "opacity .15s" }}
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
      <Typography noWrap sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 14.5 }, letterSpacing: -0.2, maxWidth: { xs: 140, sm: 220 } }}>
        {company?.name}
      </Typography>
      <Typography noWrap sx={{ fontSize: 11.5, fontWeight: 600, color: "text.secondary" }}>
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
        sx={{ display: { xs: "none", lg: "inline-flex" }, color: "text.secondary" }}
      >
        Companies
      </ShortcutLinkButton>
      <DownloadReport />
      {fy.locked ? null : (
        <NewMenu openAccount={openAccount} openLedger={openLedger} openGroup={openGroup} openMany={openMany} />
      )}
      {/* Phones have it beside the page's title. */}
      <NewEntryButton sx={{ height: 36, display: { xs: "none", md: "inline-flex" } }} />
    </Stack>
  );
};

function useCompanyNav(fyId: string): DashboardNavItem[] {
  const router = useRouter();
  const base = "/company/" + fyId;
  const section = useSection(base);

  useEffect(() => {
    [base, base + "/accounts", base + "/ledgers", base + "/groups", base + "/transactions"].forEach(
      (href) => router.prefetch(href)
    );
  }, [base, router]);

  return [
    { label: "Statements", href: base, icon: <InsightsOutlined />, active: section === "statements", shortcut: "shift+1" },
    { label: "Accounts", href: base + "/accounts", icon: <AccountBalanceWalletOutlined />, active: section === "accounts", shortcut: "shift+2" },
    { label: "Ledgers", href: base + "/ledgers", icon: <MenuBookOutlined />, active: section === "ledgers", shortcut: "shift+3" },
    { label: "Groups", href: base + "/groups", icon: <AccountTreeOutlined />, active: section === "groups", shortcut: "shift+4" },
    { label: "Entries", href: base + "/transactions", icon: <ReceiptLongOutlined />, active: section === "transactions", shortcut: "shift+5" },
    { label: "Monthly", href: base + "/monthly", icon: <CalendarMonthOutlined />, active: section === "monthly", shortcut: "shift+6", desktopOnly: true },
    { label: "Check books", href: base + "/check", icon: <FactCheckOutlined />, active: section === "check", shortcut: "shift+7", desktopOnly: true },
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
        <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: "#fff" }}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Skeleton variant="rounded" width={38} height={38} sx={{ bgcolor: "#F4F4F5", borderRadius: 2.5 }} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width="70%" height={14} sx={{ bgcolor: "#F4F4F5" }} />
              <Skeleton width="40%" height={11} sx={{ bgcolor: "#F4F4F5" }} />
            </Box>
          </Stack>
        </Box>
      }
      mobileTitle={<Skeleton width={120} height={18} sx={{ bgcolor: "#EBEBED" }} />}
    >
      <PageSkeleton />
    </DashboardLayout>
  );
}

function CompanyLayoutBody({ children, fyId }: { children: React.ReactNode; fyId: string }) {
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
    return <LoadingCompanyLayout fyId={fyId} />;
  }

  return (
    <DashboardLayout
      primaryToolbar={
        <ShortcutLinkButton href={"/"} shortcut={"ctrl+q"} size="small" startIcon={<ArrowBack />}>
          Companies
        </ShortcutLinkButton>
      }
    >
      {(
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ minHeight: "60vh", px: 3, textAlign: "center" }}
        >
          <Typography variant="h5">These books are not available</Typography>
          <Typography color="text.secondary">
            This financial year is missing, or it belongs to another account.
          </Typography>
          <Button component={Link} href="/" variant="contained">
            Back to companies
          </Button>
        </Stack>
      )}
    </DashboardLayout>
  );
}

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];

  return (
    <YearProvider fyId={id}>
      <CompanyLayoutBody fyId={id}>{children}</CompanyLayoutBody>
    </YearProvider>
  );
}
