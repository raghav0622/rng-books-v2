"use client";

import { EdgeSidebar, SidebarContent } from "@mui-treasury/layout";
import { PropsWithChildren } from "react";

const DashboardSidebar: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <EdgeSidebar anchor="left">
      <SidebarContent>{children}</SidebarContent>
    </EdgeSidebar>
  );
};

export default DashboardSidebar;
