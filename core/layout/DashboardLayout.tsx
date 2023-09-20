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
  AppBar,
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
import { Logout } from "@mui/icons-material";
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
  secondaryToolbar,
}: {
  children: ReactNode;
  sidebar?: React.ReactNode;
  primaryToolbar?: React.ReactNode | undefined;
  secondaryToolbar?: React.ReactNode;
  sidebarView?: boolean;
}) {
  const { sidebar: sidebarValue, setSidebar } = useLayoutCtx();

  const user = useCurrentUserStrict();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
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
              height: Boolean(secondaryToolbar) ? 112 : 56,
            },
            md: {
              position: "sticky",
              height: Boolean(secondaryToolbar) ? 112 : 56,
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
      <Header color="primary">
        <Box
          sx={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            px: 2,
            gap: 2,
            boxSizing: "border-box",
            height: 56,
            width: "100%",
          }}
        >
          {sidebar ? (
            <EdgeTrigger
              target={{
                anchor: "left",
                field: isMobile ? "open" : "collapsed",
              }}
              tabIndex={-1}
            >
              {/* @ts-expect-error */}
              {(open, setOpen) => <MenuTrigger open={open} setOpen={setOpen} />}
            </EdgeTrigger>
          ) : null}
          <Typography variant="h6" fontWeight={700}>
            RNG Books
          </Typography>
          <Divider
            flexItem
            variant="middle"
            orientation="vertical"
            color="#efefef"
            sx={{ height: 40, mt: "6px" }}
          />
          <Stack direction="row" gap={1}>
            <Avatar sx={{ width: 36, height: 36 }}>{user.name[0]}</Avatar>
            <Stack>
              <Typography fontSize="90%">{user?.name}</Typography>
              <Typography fontSize="60%" variant="caption">
                {user?.email}
              </Typography>
            </Stack>
          </Stack>

          <div style={{ flexGrow: 1 }} />
          {!!primaryToolbar ? primaryToolbar : null}

          <Tooltip title={"Logout"}>
            <IconButton
              onClick={async () => {
                await logout();
                startTransition(() => {
                  router.refresh();
                });
              }}
              color="inherit"
              size="small"
            >
              <Logout />
            </IconButton>
          </Tooltip>
        </Box>

        {!!secondaryToolbar ? (
          <>
            <AppBar
              position="relative"
              color="transparent"
              sx={{
                py: 1,
                boxShadow: 2,
                borderBottom: 1,
                borderColor: "divider",
                background: "white",
                boxSizing: "border-box",
                height: 56,
                width: "100%",
                flex: 1,
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                px: 2,
                gap: 1,
              }}
            >
              {secondaryToolbar}
            </AppBar>
          </>
        ) : null}
      </Header>
      {sidebarValue ? <DashboardSidebar>{sidebar}</DashboardSidebar> : null}
      <Content>{children}</Content>
    </Root>
  );
}
