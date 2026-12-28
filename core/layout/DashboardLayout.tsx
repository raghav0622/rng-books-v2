"use client";

import { lockNow, useAppLock } from "@/core/lock/appLock";
import { AppLockDialog, NotificationsDialog } from "@/core/windows";
import { forgetReminders } from "@/core/pwa/notify";
import { OfflineNote } from "./OfflineNote";
import { PageLoader } from "../navigation/PageLoader";
import { usePendingPath } from "../navigation/progress";
import { useCurrentUserStrict, useLogout } from "@/core";
import { allSent, countAside, useUnsent } from "@/core/year/sessions";
import { heading, tokens, topBar } from "@/core/theme/theme";
import { BrandMark } from "./BrandMark";
import { HeaderTitle, HeaderTitleContext } from "./headerTitle";
import { InstallMenuItem } from "./InstallApp";
import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "@/components/formatShortcut";
import { usePhoneLayout } from "@/components/LongList";
export { HeaderTitleContext };
export { BrandMark };
import { Add, ArrowBack, Fingerprint, HelpOutline, LockOutlined, Logout, NotificationsNoneOutlined, UnfoldMore } from "@mui/icons-material";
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
import { goBack } from "@/core/navigation/address";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import * as React from "react";
import { useEffect, ReactNode, useState } from "react";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { useFirestore } from "@/core/firebase";

import { HEADER_HEIGHT, SIDEBAR_WIDTH, barEdge } from "./constants";
export { HEADER_HEIGHT };

/** What is at the very top of the page: which one it is, and one line on it. */
function PageTitle({ value, under }: { value: NonNullable<HeaderTitle>; under?: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0, display: { md: "flex" }, alignItems: "baseline", columnGap: 1.25 }}>
      <Typography component="h1" noWrap sx={{ ...heading, fontSize: { xs: 21, md: 28 }, lineHeight: 1.12, "@media (max-width: 345px)": { fontSize: 18, fontStretch: "75%" } }}>
        {value.title}
      </Typography>
      {under ? (
        <Typography component="div" noWrap sx={{ display: { md: "none" }, fontSize: 12.5, lineHeight: 1.25, opacity: 0.8 }}>
          {under}
        </Typography>
      ) : null}
      {value.subtitle ? (
        <Typography noWrap sx={{ display: { xs: "none", lg: "block" }, fontSize: 13.5, color: value.colour ? "inherit" : "text.secondary", opacity: value.colour ? 0.85 : 1 }}>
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
  /** Not in the phone's bar, which has room for five: there it is behind the picture of the person. */
  desktopOnly?: boolean;
};

/** The app, and below it whose books are open. It leads to all companies. */
function Brand({ under, onClick }: { under?: ReactNode; onClick?: () => void }) {
  return (
    <ButtonBase
      component={Link}
      href="/"
      onClick={onClick}
      aria-label="All companies"
      sx={{ gap: 1.25, justifyContent: "flex-start", textAlign: "left", minWidth: 0, borderRadius: "14px", "&:hover": { bgcolor: "action.hover" }, p: "6px 8px" }}
    >
      <BrandMark />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.15, letterSpacing: "-0.01em" }}>
          RNG Books
        </Typography>
        <Typography component="div" noWrap sx={{ fontSize: 13, lineHeight: 1.3, color: "text.secondary" }}>{under ?? "Hisaab, sorted"}</Typography>
      </Box>
    </ButtonBase>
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
        width: 34,
        height: 34,
        borderRadius: "11px",
        fontSize: 15,
        fontWeight: 700,
        color: tokens.sand,
        backgroundColor: tokens.earth,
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
            p: 0.75,
            flexShrink: 0,
            borderRadius: "14px",
            "&:hover": { bgcolor: tokens.soft },
          }}
        >
          {avatar}
          <Box sx={{ minWidth: 0, flex: 1, textAlign: "left" }}>{nameAndEmail}</Box>
          <UnfoldMore sx={{ fontSize: 17, color: "text.disabled" }} />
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

/** The open page is on sand, in the side menu as in the phone's bar. */
const here = { color: tokens.ink, bgcolor: tokens.glow } as const;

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
      aria-current={item.active ? "page" : undefined}
      sx={{
        width: "100%",
        justifyContent: "flex-start",
        gap: 1.5,
        px: 1.5,
        height: 44,
        borderRadius: "14px",
        fontSize: 15,
        fontWeight: 600,
        transition: "background-color .15s, color .15s",
        ...(item.active ? here : { color: tokens.muted, "&:hover": { bgcolor: tokens.soft, color: tokens.ink } }),
        "& svg": { fontSize: 21 },
      }}
    >
      {item.icon}
      <Box component="span" sx={{ flex: 1, textAlign: "left" }}>
        {item.label}
      </Box>
      {item.shortcut ? (
        <KeyboardOnly>
          {/* Shown while the menu is pointed at. */}
          <Box component="span" sx={{ fontSize: 11.5, fontWeight: 500, color: tokens.faint, opacity: 0, transition: "opacity .15s", "aside:hover &, a:focus-visible &": { opacity: 1 } }}>
            {formatShortcut(item.shortcut)}
          </Box>
        </KeyboardOnly>
      ) : null}
    </ButtonBase>
  );
}

function SideMenu({ nav, title, newEntry }: { nav: DashboardNavItem[]; title?: ReactNode; newEntry?: () => void }) {
  const router = useRouter();
  const hasKeyboard = useHasKeyboard();
  useHotkeys("ctrl+q", (e) => (e.preventDefault(), router.push("/")));
  return (
    <Box
      component="aside"
      sx={{
        display: { xs: "none", md: "flex" },
        flexDirection: "column",
        position: "fixed",
        inset: "0 auto 0 0",
        width: SIDEBAR_WIDTH,
        bgcolor: "#fff",
        borderRight: `1px solid ${tokens.line}`,
        px: 1.25,
        py: 1.5,
        zIndex: 1200,
        // On a phone held sideways the screen is lower than the menu.
        overflowX: "hidden",
        overflowY: "auto",
      }}
    >
      <Brand under={title} />
      <Stack component="nav" spacing={0.25} sx={{ mt: 1.5 }}>
        {nav.map((item) => (
          <SidebarNavLink key={item.href} item={item} />
        ))}
      </Stack>
      {newEntry ? (
        <Button
          variant="contained"
          size="large"
          startIcon={<Add />}
          onClick={newEntry}
          title={hasKeyboard ? "New entry (N)" : undefined}
          sx={{ mt: 1.25, flexShrink: 0, px: 1.5, justifyContent: "flex-start", "& .MuiButton-startIcon": { ml: 0, mr: 1.5, "& > *:nth-of-type(1)": { fontSize: 21 } } }}
        >
          New entry
        </Button>
      ) : null}
      <Box sx={{ flex: 1, minHeight: 12 }} />
      <ButtonBase
        component={Link}
        href="/docs"
        sx={{ justifyContent: "flex-start", gap: 1.5, px: 1.5, minHeight: 40, mb: 0.5, borderRadius: "14px", fontSize: 14.5, fontWeight: 500, color: tokens.muted, "&:hover": { color: tokens.ink, bgcolor: tokens.soft } }}
      >
        <HelpOutline sx={{ fontSize: 20 }} />
        Help & docs
      </ButtonBase>
      <UserMenu row />
    </Box>
  );
}

/** Phones: the pages and "New entry", where the thumb is. */
function BottomBar({ nav, newEntry }: { nav: DashboardNavItem[]; newEntry?: () => void }) {
  const place = {
    flex: "1 1 0",
    flexDirection: "column",
    gap: 0.25,
    height: 52,
    minWidth: 0,
    borderRadius: "17px",
    fontSize: 11.5,
    fontStretch: "88%",
    fontWeight: 600,
    lineHeight: 1.2,
    "& svg": { fontSize: 22 },
  } as const;
  const words = (text: string) => (
    <Box component="span" className="nav-label" sx={{ maxWidth: "100%", overflow: "hidden", textOverflow: "clip", whiteSpace: "nowrap" }}>
      {text}
    </Box>
  );
  return (
    <Box
      component="nav"
      sx={{
        display: { xs: "flex", md: "none" },
        position: "fixed",
        left: 8,
        right: 8,
        bottom: "calc(8px + env(safe-area-inset-bottom))",
        zIndex: 1100,
        p: "5px",
        gap: "2px",
        borderRadius: "22px",
        maxWidth: 560,
        mx: "auto",
        bgcolor: "#fff",
        boxShadow: `0 0 0 1px ${tokens.line}, 0 12px 24px -12px rgba(44,40,36,.5)`,
        // Phone on its side: little height, so icons only.
        "@media (orientation: landscape) and (max-height: 500px)": { "& .nav-label": { display: "none" }, "& > *": { height: 38 } },
        "@media (max-width: 339.95px)": { "& .nav-label": { fontSize: 10.5, fontStretch: "78%" } },
      }}
    >
      {nav.filter((item) => !item.desktopOnly).map((item) => (
        <ButtonBase key={item.href} component={Link} href={item.href} aria-current={item.active ? "page" : undefined} sx={{ ...place, ...(item.active ? here : { color: tokens.muted }) }}>
          {item.icon}
          {words(item.label)}
        </ButtonBase>
      ))}
      {newEntry ? (
        <ButtonBase aria-label="New entry" onClick={newEntry} sx={{ ...place, flexGrow: 1.12, bgcolor: tokens.earth, color: "#fff", "& svg": { fontSize: 22, color: tokens.sand } }}>
          <Add />
          {words("New entry")}
        </ButtonBase>
      ) : null}
    </Box>
  );
}

export function DashboardLayout({
  children,
  primaryToolbar,
  nav: givenNav,
  company,
  newEntry,
}: {
  children: ReactNode;
  /** The app's own buttons in the top bar. */
  primaryToolbar?: ReactNode;
  /** The pages: a menu at the side, on phones a bar at the bottom. */
  nav?: DashboardNavItem[];
  /** Whose books these are and of which year. */
  company?: ReactNode;
  /** Nothing in a locked year. */
  newEntry?: () => void;
}) {
  // The pressed section lights up at once, before its page is ready.
  const pending = usePendingPath();
  const nav = givenNav?.some((item) => item.href === pending)
    ? givenNav.map((item) => ({ ...item, active: item.href === pending }))
    : givenNav;
  const hasNav = !!nav && nav.length > 0;
  // A phone has the bar at the bottom, a wider screen the menu at the side: the other one is not drawn.
  const phone = usePhoneLayout();
  const [title, setTitle] = useState<HeaderTitle>(null);
  const colour = title?.colour;
  // The browser tab and history say which page it is.
  const tabTitle = typeof title?.title === "string" ? title.title : null;
  useEffect(() => {
    document.title = tabTitle ? `${tabTitle} · RNG Books` : "RNG Books";
  }, [tabTitle]);

  return (
    <HeaderTitleContext.Provider value={setTitle}>
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      {hasNav && !phone ? <SideMenu nav={nav!} title={company} newEntry={newEntry} /> : null}

      <Box sx={{ pl: hasNav ? { md: `${SIDEBAR_WIDTH}px` } : 0 }}>
        <Box
          component="header"
          sx={[
            {
              position: "sticky",
              top: 0,
              zIndex: 1100,
              height: { xs: HEADER_HEIGHT.phone, md: HEADER_HEIGHT.wide },
              display: "flex",
              alignItems: "center",
              gap: { xs: 0.75, sm: 1 },
              px: { xs: 1, md: hasNav ? barEdge : 2.5 },
            },
            colour
              ? {
                  bgcolor: colour.c,
                  color: colour.on,
                  // Its buttons are the light cards that lie on a group's colour.
                  "& .MuiButton-root, & .MuiIconButton-root, & .bar-box": {
                    color: "inherit",
                    bgcolor: "rgba(255,255,255,.6)",
                    "&:hover": { bgcolor: "#fff" },
                  },
                }
              : topBar,
          ]}
        >
          {title?.back ? (
            <Tip title="Back">
              <IconButton
                component={Link}
                href={title.back}
                onClick={(event) => {
                  // In a new tab it is the list that opens.
                  if (event.ctrlKey || event.metaKey || event.shiftKey || !title.back) return;
                  event.preventDefault();
                  goBack(title.back);
                }}
                sx={{ width: 40, height: 40, flexShrink: 0, "&&": { bgcolor: "transparent" } }}
              >
                <ArrowBack />
              </IconButton>
            </Tip>
          ) : hasNav ? (
            <Box component={Link} href="/" aria-label="All companies" sx={{ display: { xs: "flex", md: "none" }, flexShrink: 0, p: "5px" }}>
              <BrandMark size={30} />
            </Box>
          ) : (
            <Brand />
          )}
          {title ? (
            // Without a menu at the side the app's own name stands before it.
            <Box sx={{ minWidth: 0, flex: { xs: "1 1 0", md: "0 1 auto" }, ...(hasNav ? null : { display: { xs: "none", md: "block" }, pl: 1.75, borderLeft: `1px solid ${tokens.line}` }) }}>
              <PageTitle value={title} under={title.colour ? title.subtitle : company} />
            </Box>
          ) : null}
          <Box
            sx={{
              flex: { xs: title && hasNav ? "none" : 1, md: 1 },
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
          {phone && title?.menu ? (
            title.menu
          ) : (
            <Box sx={{ display: hasNav ? { xs: "block", md: "none" } : "block", flexShrink: 0 }}>
              <UserMenu pages={nav?.filter((item) => item.desktopOnly)} />
            </Box>
          )}
        </Box>
        <Box component="main" sx={{ pb: { xs: `calc(${hasNav ? 84 : 32}px + var(--note, 0px) + env(safe-area-inset-bottom))`, md: "calc(32px + var(--note, 0px))" }, overflowX: "clip" }}>
          <PageLoader>{children}</PageLoader>
        </Box>
      </Box>

      <OfflineNote low={!hasNav} />
      {hasNav && phone ? <BottomBar nav={nav!} newEntry={newEntry} /> : null}
    </Box>
    </HeaderTitleContext.Provider>
  );
}
