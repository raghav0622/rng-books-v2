"use client";
import { EdgeTrigger, Header, Root } from "@mui-treasury/layout";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import { ReactNode, useEffect } from "react";

import { UserMenu } from "@/core/components";
import Menu from "@mui/icons-material/Menu";
import { Theme, Typography, useMediaQuery } from "@mui/material";
import { useHotkeys } from "react-hotkeys-hook";
import { useLayoutCtx } from "./LayoutContext";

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
      <Menu />
    </IconButton>
  );
};

export function DashboardLayout({
  children,
  viewSidebar = true,
}: {
  children: ReactNode;
  viewSidebar?: boolean;
}) {
  const { sidebar, setSidebar } = useLayoutCtx();

  useEffect(() => {
    if (viewSidebar !== undefined) {
      setSidebar(viewSidebar);
    }
  }, [viewSidebar]);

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
              height: 64,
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
          sx={{ flex: 1, display: "flex", alignItems: "center", px: 2, gap: 1 }}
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
          <UserMenu />
        </Box>
      </Header>
      {children}
    </Root>
  );
}

export default DashboardLayout;
