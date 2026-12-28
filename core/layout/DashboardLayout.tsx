"use client";

import { lockNow, useAppLock } from "@/core/lock/appLock";
import { AppLockDialog, NotificationsDialog } from "@/core/windows";
import { forgetReminders } from "@/core/pwa/notify";
import { OfflineNote } from "./OfflineNote";
import { PageLoader } from "../navigation/PageLoader";
import { usePendingPath } from "../navigation/progress";
import { useCurrentUserStrict, useLogout } from "@/core";
import { allSent, countAside, useUnsent } from "@/core/year/sessions";
import { tokens } from "@/core/theme/theme";
import { BrandMark } from "./BrandMark";
import { HeaderTitle, HeaderTitleContext } from "./headerTitle";
import { InstallMenuItem } from "./InstallApp";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { usePhoneLayout } from "@/components/LongList";
export { HeaderTitleContext };
export { BrandMark };
import { Fingerprint, HelpOutline, LockOutlined, Logout, NotificationsNoneOutlined, UnfoldMore } from "@mui/icons-material";
import {
  Avatar,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  LinearProgress,
  ListItemIcon,
  MenuItem,
} from "@mui/material";
import { Box, ButtonBase, Dialog, IconButton, Menu, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import * as React from "react";
import { useEffect, ReactNode, useState } from "react";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { useFirestore } from "@/core/firebase";

import { HEADER_HEIGHT } from "./constants";
export { HEADER_HEIGHT };
const SIDEBAR_WIDTH = 256;

function HeaderTitleView({ value }: { value: HeaderTitle }) {
  if (!value) return null;
  return (
    <Box sx={{ minWidth: 0, lineHeight: 1.2 }}>
      <Stack direction="row" alignItems="baseline" spacing={1}>
        <Typography noWrap sx={{ fontWeight: 700, fontSize: 18, letterSpacing: "-0.015em" }}>
          {value.title}
        </Typography>
        {value.eyebrow ? (
          <Typography
            noWrap
            sx={{ display: { xs: "none", lg: "block" }, fontSize: 13, color: "text.secondary" }}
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
        <Typography sx={{ fontWeight: 700, fontSize: 17, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
          RNG Books
        </Typography>
        <Typography sx={{ fontSize: 12, lineHeight: 1.3, color: "text.secondary" }}>Hisaab, sorted</Typography>
      </Box>
    </Stack>
  );
}

/** Logging out clears this device, so what only this device has is sent first, or asked about. */
function useSignOut() {
  const logout = useLogout();
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();
  const [state, setState] = useState<"idle" | "sending" | "asking">("idle");
  const [aside, setAside] = useState(0);
  const unsent = useUnsent();

  const leave = async () => {
    setState("idle");
    await forgetReminders().catch(() => undefined);
    // Ends with a fresh start of the app.
    await logout();
  };
  const signOut = async () => {
    const slow = setTimeout(() => setState("sending"), 300);
    const sent = await allSent(userId, db);
    const left = await countAside(userId);
    clearTimeout(slow);
    if (sent && !left) return leave();
    setAside(left);
    setState("asking");
  };

  const unsentText = unsent ? (unsent === 1 ? "1 change" : `${unsent} changes`) : "";
  const asideText = aside ? (aside === 1 ? "1 entry" : `${aside} entries`) : "";
  const lost = [unsentText, asideText].filter(Boolean).join(" and ");
  const content = state === "idle" ? null : (
    <Dialog open onClose={state === "asking" ? () => setState("idle") : undefined} fullWidth maxWidth="xs">
      <DialogTitle>{state === "sending" ? "Sending your last changes" : lost ? `Log out and lose ${lost}?` : "Log out?"}</DialogTitle>
      <DialogContent>
        {state === "sending" ? (
          <LinearProgress />
        ) : (
          <Stack spacing={1}>
            {unsent ? (
              <Typography variant="body2" color="text.secondary">
                {unsentText} {unsent === 1 ? "is" : "are"} only on this device, because the internet could not be reached. Stay, and
                {unsent === 1 ? " it goes" : " they go"} into your books as soon as you are connected.
              </Typography>
            ) : null}
            {aside ? (
              <Typography variant="body2" color="text.secondary">
                {asideText} could not be added to your books and {aside === 1 ? "is" : "are"} only on this device. To keep
                {aside === 1 ? " it" : " them"}, open the year, then Check books, then Get entries back.
              </Typography>
            ) : null}
            {lost ? null : (
              <Typography variant="body2" color="text.secondary">
                Everything is in your books now.
              </Typography>
            )}
          </Stack>
        )}
      </DialogContent>
      {state === "asking" ? (
        <DialogActions>
          <Button color="error" onClick={leave}>{lost ? "Log out anyway" : "Log out"}</Button>
          <Button variant="contained" autoFocus onClick={() => setState("idle")}>Stay</Button>
        </DialogActions>
      ) : null}
    </Dialog>
  );
  return { signOut, content };
}

/** The person who is signed in, and what is set for them: a row in the sidebar, elsewhere the avatar alone. */
function UserMenu({ row, pages = [] }: { row?: boolean; /** Pages that are in no other menu. */ pages?: DashboardNavItem[] }) {
  const user = useCurrentUserStrict();
  const { signOut, content: signOutContent } = useSignOut();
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
        fontWeight: 600,
        color: tokens.brassLight,
        background: tokens.umberGradient,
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
            border: "1px solid #E6E2DA",
            "&:hover": { borderColor: "#A69D8F" },
          }}
        >
          {avatar}
          <Box sx={{ minWidth: 0, flex: 1, textAlign: "left" }}>{nameAndEmail}</Box>
          <UnfoldMore sx={{ fontSize: 18, color: "text.secondary" }} />
        </ButtonBase>
      ) : (
        <Tip title={user.name || "Account"}>
          <IconButton onClick={(e) => setAnchor(e.currentTarget)} sx={{ p: 0.25 }}>
            {avatar}
          </IconButton>
        </Tip>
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
              ...pages.map((page) => (
                <MenuItem key={page.href} component={Link} href={page.href} selected={page.active} onClick={() => setAnchor(null)}>
                  <ListItemIcon sx={{ "& svg": { fontSize: 20 } }}>{page.icon}</ListItemIcon>
                  {page.label}
                </MenuItem>
              )),
              ...(pages.length ? [<Divider key="line-2" sx={{ my: 0.5 }} />] : []),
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
      {signOutContent}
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
      sx={{
        width: "100%",
        justifyContent: "flex-start",
        gap: 1.5,
        px: 1.5,
        height: 40,
        borderRadius: "8px",
        fontSize: 14.5,
        fontWeight: item.active ? 600 : 500,
        color: item.active ? "#221D17" : "#5C5245",
        transition: "background-color .15s, color .15s",
        bgcolor: item.active ? "#fff" : "transparent",
        boxShadow: item.active ? "0 0 0 1px #E6E2DA, 0 1px 3px rgba(52,40,20,.08)" : "none",
        "&:hover": { bgcolor: item.active ? "#fff" : "#F1EEE8", color: "#221D17" },
        // The open page is marked in brass.
        "& svg": { fontSize: 20, color: item.active ? tokens.brass : "#8B8173" },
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
            fontSize: 11,
            fontWeight: 500,
            color: "#A69D8F",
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
        border: "1px solid #E6E2DA",
        backdropFilter: "blur(14px)",
        boxShadow: "0 2px 6px rgba(52,40,20,.06), 0 14px 34px -12px rgba(52,40,20,.32)",
      }}
    >
      {nav.filter((item) => !item.desktopOnly).map((item) => (
        <ButtonBase
          key={item.href}
          component={Link}
          href={item.href}
          sx={{
            flex: 1,
            flexDirection: "column",
            gap: 0.25,
            py: 0.9,
            minWidth: 0,
            borderRadius: 3.5,
            fontSize: { xs: 10, sm: 10.5 },
            fontWeight: 600,
            color: item.active ? "#221D17" : "#756C5F",
            background: item.active ? "#F5F3EF" : "transparent",
            "& svg": { fontSize: 21, color: item.active ? tokens.brass : "inherit" },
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
  // A phone has the bar at the bottom, a wider screen the menu at the side: the other one is not drawn.
  const phone = usePhoneLayout();
  const [headerTitle, setHeaderTitle] = useState<HeaderTitle>(null);
  // The browser tab and history say which page it is.
  const tabTitle = typeof headerTitle?.title === "string" ? headerTitle.title : null;
  useEffect(() => {
    document.title = tabTitle ? `${tabTitle} · RNG Books` : "RNG Books";
  }, [tabTitle]);

  return (
    <HeaderTitleContext.Provider value={setHeaderTitle}>
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      {hasNav && !phone ? (
        <Box
          component="aside"
          sx={{
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            position: "fixed",
            inset: "0 auto 0 0",
            width: SIDEBAR_WIDTH,
            background: "#FAF9F7",
            borderRight: "1px solid #E6E2DA",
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
              borderRadius: "8px",
              fontSize: 14,
              fontWeight: 500,
              color: "#5C5245",
              "&:hover": { color: "#221D17", bgcolor: "#F1EEE8" },
              "& svg": { color: "#8B8173" },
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
            bgcolor: "rgba(246,245,242,.82)",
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
            // Without a sidebar the app's own name stands before it.
            <Box sx={{ display: { xs: "none", md: "block" }, minWidth: 0, flexShrink: 1, ...(hasNav ? null : { pl: 1.75, borderLeft: `1px solid ${tokens.edge}` }) }}>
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
            <UserMenu pages={nav?.filter((item) => item.desktopOnly)} />
          </Box>
        </Box>
        <Box component="main" sx={{ pb: hasNav ? { xs: 12, md: 4 } : 4, overflowX: "clip" }}>
          <PageLoader>{children}</PageLoader>
        </Box>
      </Box>

      <OfflineNote />
      {hasNav && phone ? <MobileBottomNav nav={nav!} /> : null}
    </Box>
    </HeaderTitleContext.Provider>
  );
}
