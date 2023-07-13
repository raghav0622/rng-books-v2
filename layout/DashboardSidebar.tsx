"use client";

import { EdgeSidebar, SidebarContent } from "@mui-treasury/layout";
import { List, Stack } from "@mui/material";
import { PropsWithChildren } from "react";

const DashboardSidebar: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <EdgeSidebar anchor="left">
      <SidebarContent>
        <Stack gap={1}>
          <List>{children}</List>
        </Stack>
      </SidebarContent>
    </EdgeSidebar>
  );
};

export default DashboardSidebar;
