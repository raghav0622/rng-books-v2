"use client";
import { UserMenu } from "@/core/components";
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
  Box,
  IconButton,
  Theme,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { PropsWithChildren, ReactNode, useEffect } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { useLayoutCtx } from "./LayoutContext";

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
  primaryToolbar?: React.ReactNode;
  secondaryToolbar?: React.ReactNode;
  sidebarView?: boolean;
}) {
  const { sidebar: sidebarValue, setSidebar } = useLayoutCtx();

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
              height: 112,
            },
            md: {
              position: "sticky",
              height: 112,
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
            gap: 1,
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
          <div style={{ flexGrow: 1 }} />
          {!!primaryToolbar ? primaryToolbar : null}

          <UserMenu />
        </Box>

        {!!secondaryToolbar ? (
          <>
            <AppBar
              position="relative"
              color="transparent"
              sx={{
                py: 1,
                boxShadow: 0,
                borderBottom: 1,
                borderColor: "divider",
                background: "white",
                boxSizing: "border-box",
                height: 56,
                width: "100%",
              }}
            >
              <Box
                sx={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  px: 2,
                  gap: 1,
                }}
              >
                {secondaryToolbar}
              </Box>
            </AppBar>
          </>
        ) : null}
      </Header>
      {sidebarValue ? <DashboardSidebar>{sidebar}</DashboardSidebar> : null}
      <Content>{children}</Content>
    </Root>
  );
}
