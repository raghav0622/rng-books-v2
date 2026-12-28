"use client";

import { AppLockDialog } from "@/core/lock/AppLockDialog";
import { lockNow, useAppLock } from "@/core/lock/appLock";
import { NotificationsDialog } from "@/core/pwa/NotificationsDialog";
import { forgetReminders } from "@/core/pwa/notify";
import { OfflineNote } from "./OfflineNote";
import { PageLoader } from "../navigation/PageLoader";
import { usePendingPath } from "../navigation/progress";
import { useCurrentUserStrict, useLogout } from "@/core";
import { tokens } from "@/core/theme/theme";
import { BrandMark } from "./BrandMark";
import { HeaderTitle, HeaderTitleContext } from "./headerTitle";
import { InstallMenuItem } from "./InstallApp";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
export { HeaderTitleContext };
export { BrandMark };
import { Fingerprint, HelpOutline, LockOutlined, Logout, NotificationsNoneOutlined, UnfoldMore } from "@mui/icons-material";
import {
  Avatar,
  Box,
  ButtonBase,
  Divider,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import * as React from "react";
import { useEffect, ReactNode, useState, useTransition } from "react";
import { Keys, useHotkeys } from "react-hotkeys-hook";

import { HEADER_HEIGHT } from "./constants";
export { HEADER_HEIGHT };
const SIDEBAR_WIDTH = 256;

function HeaderTitleView({ value }: { value: HeaderTitle }) {
  if (!value) return null;
  return (
    <Box sx={{ minWidth: 0, lineHeight: 1.2 }}>
      <Stack direction="row" alignItems="baseline" spacing={1}>
        <Typography noWrap sx={{ fontWeight: 800, fontSize: 18, letterSpacing: -0.4 }}>
          {value.title}
        </Typography>
        {value.eyebrow ? (
          <Typography
            noWrap
            sx={{ display: { xs: "none", lg: "block" }, fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "text.secondary" }}
          >
            {value.eyebrow}
          </Typography>
        ) : null}
      </Stack>
      {value.subtitle ? (
        <Typography noWrap sx={{ display: { xs: "none", lg: "block" }, fontSize: 12.5, color: "text.secondary" }}>
          {value.subtitle}
        </Typography>
      ) : null}
    </Box>
  );
}

export type DashboardNavItem = {
  label: string;
  href: string;
  icon: ReactNode;
  active: boolean;
  shortcut?: Keys;
  /** Sidebar only: the phone bar has room for five. */
  desktopOnly?: boolean;
};

function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Stack
      component={Link}
      href="/"
      direction="row"
      spacing={1.25}
      alignItems="center"
      sx={{ textDecoration: "none", color: "text.primary", flexShrink: 0 }}
    >
      <BrandMark />
      <Box sx={{ lineHeight: 1 }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.4, lineHeight: 1.1 }}>
          RNG Books
        </Typography>
        <Typography
          sx={{
            fontSize: 10.5,
            fontWeight: 600,
            letterSpacing: 1.4,
            textTransform: "uppercase",
            color: "text.secondary",
          }}
        >
          Hisaab, sorted
        </Typography>
      </Box>
    </Stack>
  );
}

function useSignOut() {
  const logout = useLogout();
  const router = useRouter();
  const [, startTransition] = useTransition();
  return async () => {
    await forgetReminders().catch(() => undefined);
    await logout();
    startTransition(() => router.refresh());
  };
}

/** The person who is signed in, and what is set for them: a row in the sidebar, elsewhere the avatar alone. */
function UserMenu({ row }: { row?: boolean }) {
  const user = useCurrentUserStrict();
  const signOut = useSignOut();
  const [notifications, setNotifications] = useState(false);
  const [lockSettings, setLockSettings] = useState(false);
  const lockOn = !!useAppLock();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const avatar = (
    <Avatar
      sx={{
        width: { xs: 32, sm: 36 },
        height: { xs: 32, sm: 36 },
        fontSize: 15,
        fontWeight: 700,
        background: tokens.brandGradient,
      }}
    >
      {user.name?.[0]?.toUpperCase() || "?"}
    </Avatar>
  );
  const nameAndEmail = (
    <>
      <Typography noWrap sx={{ fontSize: row ? 13.5 : undefined, fontWeight: 700 }}>
        {user.name}
      </Typography>
      <Typography noWrap sx={{ fontSize: row ? 12 : 14, color: "text.secondary" }}>
        {user.email}
      </Typography>
    </>
  );

  return (
    <>
      {row ? (
        <ButtonBase
          aria-haspopup="menu"
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{
            gap: 1,
            p: 1,
            flexShrink: 0,
            borderRadius: 3,
            bgcolor: "#fff",
            border: "1px solid #E4E4E7",
            "&:hover": { borderColor: "#A1A1AA" },
          }}
        >
          {avatar}
          <Box sx={{ minWidth: 0, flex: 1, textAlign: "left" }}>{nameAndEmail}</Box>
          <UnfoldMore sx={{ fontSize: 18, color: "text.secondary" }} />
        </ButtonBase>
      ) : (
        <Tooltip title={user.name || "Account"}>
          <IconButton onClick={(e) => setAnchor(e.currentTarget)} sx={{ p: 0.25 }}>
            {avatar}
          </IconButton>
        </Tooltip>
      )}
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={row ? { vertical: "top", horizontal: "left" } : { vertical: "bottom", horizontal: "right" }}
        transformOrigin={row ? { vertical: "bottom", horizontal: "left" } : { vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: row ? SIDEBAR_WIDTH - 24 : 240 } } }}
      >
        {/* The sidebar shows these beside the menu already. */}
        {row
          ? null
          : [
              <Box key="who" sx={{ px: 2, py: 1.25 }}>
                {nameAndEmail}
              </Box>,
              <Divider key="line" sx={{ my: 0.5 }} />,
              <MenuItem key="help" component={Link} href="/docs" onClick={() => setAnchor(null)}>
                <ListItemIcon>
                  <HelpOutline fontSize="small" />
                </ListItemIcon>
                Help & docs
              </MenuItem>,
            ]}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setNotifications(true);
          }}
        >
          <ListItemIcon>
            <NotificationsNoneOutlined fontSize="small" />
          </ListItemIcon>
          Notifications
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setLockSettings(true);
          }}
        >
          <ListItemIcon>
            <Fingerprint fontSize="small" />
          </ListItemIcon>
          App lock
        </MenuItem>
        {lockOn ? (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              lockNow();
            }}
          >
            <ListItemIcon>
              <LockOutlined fontSize="small" />
            </ListItemIcon>
            Lock now
          </MenuItem>
        ) : null}
        <InstallMenuItem onDone={() => setAnchor(null)} />
        <MenuItem
          onClick={async () => {
            setAnchor(null);
            await signOut();
          }}
          sx={{ color: "error.main" }}
        >
          <ListItemIcon sx={{ color: "inherit" }}>
            <Logout fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
      {notifications ? <NotificationsDialog onClose={() => setNotifications(false)} /> : null}
      {lockSettings ? <AppLockDialog onClose={() => setLockSettings(false)} /> : null}
    </>
  );
}

function SidebarNavLink({ item }: { item: DashboardNavItem }) {
  const router = useRouter();
  useHotkeys(item.shortcut || "", (e) => {
    if (item.shortcut) {
      e.preventDefault();
      router.push(item.href);
    }
  });

  return (
    <ButtonBase
      component={Link}
      href={item.href}
      prefetch
      sx={{
        width: "100%",
        justifyContent: "flex-start",
        gap: 1.5,
        px: 1.5,
        py: 1.1,
        borderRadius: 2.5,
        fontSize: 14.5,
        fontWeight: 600,
        color: item.active ? "#18181B" : "#71717A",
        position: "relative",
        transition: "background-color .15s, color .15s",
        bgcolor: item.active ? "#fff" : "transparent",
        boxShadow: item.active ? "0 1px 2px rgba(0,0,0,.06), 0 0 0 1px #E4E4E7" : "none",
        "&:hover": { bgcolor: "#F4F4F5", color: "#27272A" },
        "& svg": {
          fontSize: 20,
          color: "inherit",
        },
        "&::before": item.active
          ? {
              content: '""',
              position: "absolute",
              left: -12,
              top: 10,
              bottom: 10,
              width: 4,
              borderRadius: "0 4px 4px 0",
              background: "#FAFAFA",
            }
          : undefined,
      }}
    >
      {item.icon}
      <Box component="span" sx={{ flex: 1, textAlign: "left" }}>
        {item.label}
      </Box>
      {item.shortcut ? (
        <KeyboardOnly><Box
          component="span"
          sx={{
            fontSize: 10.5,
            fontWeight: 600,
            color: "#A1A1AA",
            border: "1px solid #E4E4E7",
            borderRadius: 1,
            px: 0.6,
            py: 0.1,
            textTransform: "uppercase",
          }}
        >
          {formatShortcut(item.shortcut)}
        </Box></KeyboardOnly>
      ) : null}
    </ButtonBase>
  );
}

function MobileBottomNav({ nav }: { nav: DashboardNavItem[] }) {
  return (
    <Box
      component="nav"
      sx={{
        display: { xs: "flex", md: "none" },
        position: "fixed",
        left: 12,
        right: 12,
        bottom: "calc(12px + env(safe-area-inset-bottom))",
        zIndex: 1100,
        p: { xs: 0.5, sm: 0.75 },
        gap: { xs: 0.25, sm: 0.5 },
        borderRadius: 5,
        maxWidth: 560,
        mx: "auto",
        // Phone on its side: little height, so icons only.
        "@media (orientation: landscape) and (max-height: 500px)": {
          bottom: "calc(6px + env(safe-area-inset-bottom))",
          p: 0.25,
          "& .nav-label": { display: "none" },
          "& a": { py: 0.6 },
        },
        background: "rgba(255,255,255,.94)",
        border: "1px solid #E4E4E7",
        backdropFilter: "blur(14px)",
        boxShadow: "0 12px 32px -12px rgba(0,0,0,.18)",
      }}
    >
      {nav.filter((item) => !item.desktopOnly).map((item) => (
        <ButtonBase
          key={item.href}
          component={Link}
          href={item.href}
          prefetch
          sx={{
            flex: 1,
            flexDirection: "column",
            gap: 0.25,
            py: 0.9,
            minWidth: 0,
            borderRadius: 3.5,
            fontSize: { xs: 10, sm: 10.5 },
            fontWeight: 700,
            color: item.active ? "#18181B" : "#71717A",
            background: item.active ? "#F4F4F5" : "transparent",
            "& svg": { fontSize: 21 },
          }}
        >
          {item.icon}
          <Box component="span" className="nav-label" sx={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {item.label}
          </Box>
        </ButtonBase>
      ))}
    </Box>
  );
}

export function DashboardLayout({
  children,
  primaryToolbar,
  nav: givenNav,
  sidebarHeader,
  mobileTitle,
  pageTitle,
}: {
  /** Replaces the full brand in the phone top bar when there is a nav. */
  mobileTitle?: ReactNode;
  /** Left side of the desktop top bar. */
  pageTitle?: ReactNode;
  children: ReactNode;
  /** Page actions shown in the top bar. */
  primaryToolbar?: ReactNode;
  /** Section links: a sidebar on desktop and a bottom bar on phones. */
  nav?: DashboardNavItem[];
  /** Context card shown at the top of the sidebar (e.g. company and year). */
  sidebarHeader?: ReactNode;
  /** @deprecated unused — kept optional so old call sites compile */
  sidebar?: ReactNode;
  /** @deprecated unused */
  secondaryToolbar?: ReactNode;
  /** @deprecated unused */
  sidebarView?: boolean;
}) {
  // The pressed section lights up at once, before its page is ready.
  const pending = usePendingPath();
  const nav = givenNav?.some((item) => item.href === pending)
    ? givenNav.map((item) => ({ ...item, active: item.href === pending }))
    : givenNav;
  const hasNav = !!nav && nav.length > 0;
  const [headerTitle, setHeaderTitle] = useState<HeaderTitle>(null);
  // The browser tab and history say which page it is.
  const tabTitle = typeof headerTitle?.title === "string" ? headerTitle.title : null;
  useEffect(() => {
    document.title = tabTitle ? `${tabTitle} · RNG Books` : "RNG Books";
  }, [tabTitle]);

  return (
    <HeaderTitleContext.Provider value={setHeaderTitle}>
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      {hasNav ? (
        <Box
          component="aside"
          sx={{
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            position: "fixed",
            inset: "0 auto 0 0",
            width: SIDEBAR_WIDTH,
            background: "#FAFAFA",
            borderRight: "1px solid #E4E4E7",
            px: 1.5,
            py: 2.25,
            zIndex: 1200,
            // On a phone held sideways the screen is lower than the menu.
            overflowX: "hidden",
            overflowY: "auto",
          }}
        >
          <Box sx={{ px: 1, mb: 3 }}>
            <Brand dark />
          </Box>
          {sidebarHeader ? <Box sx={{ mb: 2.5 }}>{sidebarHeader}</Box> : null}
          <Typography
            sx={{
              px: 1.5,
              mb: 1,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1.3,
              textTransform: "uppercase",
              color: "#A1A1AA",
            }}
          >
            Books
          </Typography>
          <Stack spacing={0.5}>
            {nav!.map((item) => (
              <SidebarNavLink key={item.href} item={item} />
            ))}
          </Stack>
          <Box sx={{ flex: 1 }} />
          <ButtonBase
            component={Link}
            href="/docs"
            sx={{
              justifyContent: "flex-start",
              gap: 1.25,
              px: 1.5,
              py: 1,
              mb: 1,
              borderRadius: 2,
              fontSize: 14,
              fontWeight: 600,
              color: "#71717A",
              "&:hover": { color: "#27272A", bgcolor: "#F4F4F5" },
            }}
          >
            <HelpOutline sx={{ fontSize: 19 }} />
            Help & docs
          </ButtonBase>
          <UserMenu row />
        </Box>
      ) : null}

      <Box sx={{ pl: hasNav ? { md: `${SIDEBAR_WIDTH}px` } : 0 }}>
        <Box
          component="header"
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 1100,
            height: HEADER_HEIGHT,
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.75, sm: 1.5 },
            px: { xs: 1, sm: 2.5, md: 3 },
            bgcolor: "rgba(246,246,247,.8)",
            backdropFilter: "saturate(180%) blur(14px)",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          {hasNav && mobileTitle ? (
            <Stack
              direction="row"
              alignItems="center"
              spacing={{ xs: 0.75, sm: 1.25 }}
              sx={{ display: { xs: "flex", md: "none" }, minWidth: 0, flexShrink: 1 }}
            >
              <Box component={Link} href="/" aria-label="All companies" sx={{ display: "flex", flexShrink: 0, "& > *": { width: { xs: 28, sm: 32 }, height: { xs: 28, sm: 32 } } }}>
                <BrandMark size={32} />
              </Box>
              <Box sx={{ minWidth: 0 }}>{mobileTitle}</Box>
            </Stack>
          ) : (
            <Box sx={{ display: hasNav ? { xs: "flex", md: "none" } : "flex" }}>
              <Brand />
            </Box>
          )}
          {pageTitle || headerTitle ? (
            <Box sx={{ display: { xs: "none", md: "block" }, minWidth: 0, flexShrink: 1 }}>
              {pageTitle ?? <HeaderTitleView value={headerTitle} />}
            </Box>
          ) : null}
          <Box
            sx={{
              flex: 1,
              // A long title is cut before a button is.
              minWidth: { xs: 0, md: "min-content" },
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: { xs: 0.5, sm: 1 },
            }}
          >
            {primaryToolbar}
          </Box>
          <Box sx={{ display: hasNav ? { xs: "block", md: "none" } : "block", flexShrink: 0 }}>
            <UserMenu />
          </Box>
        </Box>
        <Box component="main" sx={{ pb: hasNav ? { xs: 12, md: 4 } : 4, overflowX: "clip" }}>
          <PageLoader>{children}</PageLoader>
        </Box>
      </Box>

      <OfflineNote />
      {hasNav ? <MobileBottomNav nav={nav!} /> : null}
    </Box>
    </HeaderTitleContext.Provider>
  );
}
