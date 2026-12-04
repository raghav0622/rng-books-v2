"use client";

import {
  Content,
  EdgeSidebar,
  EdgeTrigger,
  Header,
  Root,
  SidebarContent,
} from "@mui-treasury/layout";
import MenuIcon from "@mui/icons-material/Menu";
import {
  Avatar,
  Box,
  Divider,
  IconButton,
  Stack,
  Theme,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { PropsWithChildren, ReactNode, useEffect } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { useLayoutCtx } from "./LayoutContext";

import { useCurrentUserStrict, useLogout } from "@/core";
import { Logout, MenuBookOutlined } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useTransition } from "react";

const DashboardSidebar: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <EdgeSidebar anchor="left">
      <SidebarContent>{children}</SidebarContent>
    </EdgeSidebar>
  );
};

const SidebarEdgeTrigger = EdgeTrigger as unknown as React.FC<{
  target: {
    anchor: "left";
    field: "open" | "collapsed";
  };
  tabIndex?: number;
  children: (
    open: boolean,
    setOpen: (next: boolean) => void
  ) => React.ReactNode;
}>;

const MenuTrigger: React.FC<{
  open: boolean;
  setOpen: (bo: boolean) => void;
}> = ({ open, setOpen }) => {
  useHotkeys("shift+`", () => {
    setOpen(!open);
  });
  return (
    <IconButton
      tabIndex={-1}
      edge="start"
      onClick={() => setOpen(!open)}
      color="inherit"
    >
      <MenuIcon />
    </IconButton>
  );
};

export function DashboardLayout({
  children,
  sidebar,
  sidebarView = false,
  primaryToolbar,
}: {
  children: ReactNode;
  sidebar?: React.ReactNode;
  primaryToolbar?: React.ReactNode | undefined;
  /** @deprecated unused — kept optional so old call sites compile */
  secondaryToolbar?: React.ReactNode;
  sidebarView?: boolean;
}) {
  const { sidebar: sidebarValue, setSidebar } = useLayoutCtx();

  const user = useCurrentUserStrict();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const logout = useLogout();
  useEffect(() => {
    if (sidebarView !== undefined) {
      setSidebar(sidebarView);
    }
  }, [sidebarView]);

  const isMobile = useMediaQuery(
    (theme: Theme) => theme.breakpoints.down("md"),
    {
      defaultMatches: false,
    }
  );

  return (
    <Root
      scheme={{
        header: {
          config: {
            xs: {
              position: "sticky",
              height: 56,
            },
            md: {
              position: "sticky",
              height: 56,
            },
          },
        },
        leftEdgeSidebar: {
          hidden: !sidebar,
          config: {
            xs: {
              variant: "temporary",
              width: "250px",
            },
            md: {
              variant: "permanent",
              headerMagnetEnabled: true,
              width: "min(25%,300px)",
              collapsible: true,
              collapsedWidth: 0,
            },
          },
        },
      }}
    >
      <Header
        sx={{
          bgcolor: "background.paper",
          color: "text.primary",
          boxShadow: "none",
          borderBottom: 1,
          borderColor: "divider",
          height: "56px !important",
          minHeight: 56,
        }}
      >
        <Box
          sx={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            px: { xs: 1.5, md: 2 },
            gap: 1,
            boxSizing: "border-box",
            height: 56,
            width: "100%",
            minWidth: 0,
          }}
        >
          {sidebar ? (
            <SidebarEdgeTrigger
              target={{
                anchor: "left",
                field: isMobile ? "open" : "collapsed",
              }}
              tabIndex={-1}
            >
              {(open, setOpen) => (
                <MenuTrigger open={open} setOpen={setOpen} />
              )}
            </SidebarEdgeTrigger>
          ) : null}
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{ flexShrink: 0 }}
          >
            <MenuBookOutlined color="primary" fontSize="small" />
            <Typography
              variant="subtitle1"
              fontWeight={700}
              sx={{ display: { xs: "none", sm: "block" }, whiteSpace: "nowrap" }}
            >
              RNG Books
            </Typography>
          </Stack>
          <Divider
            flexItem
            orientation="vertical"
            sx={{ height: 24, alignSelf: "center", display: { xs: "none", sm: "block" } }}
          />
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            {!!primaryToolbar ? primaryToolbar : null}
          </Box>
          <Stack direction="row" gap={1} alignItems="center" sx={{ flexShrink: 0 }}>
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: "primary.main",
                fontSize: 14,
              }}
            >
              {user.name?.[0] || "?"}
            </Avatar>
            <Stack sx={{ display: { xs: "none", lg: "flex" }, lineHeight: 1.1 }}>
              <Typography variant="body2" fontWeight={700}>
                {user?.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {user?.email}
              </Typography>
            </Stack>
          </Stack>

          <Tooltip title="Log out">
            <IconButton
              onClick={async () => {
                await logout();
                startTransition(() => {
                  router.refresh();
                });
              }}
              color="inherit"
              size="small"
              aria-label="Log out"
            >
              <Logout fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Header>
      {sidebarValue ? <DashboardSidebar>{sidebar}</DashboardSidebar> : null}
      <Content sx={{ bgcolor: "background.default" }}>{children}</Content>
    </Root>
  );
}
