"use client";

import { Content } from "@mui-treasury/layout";
import { PropsWithChildren, useEffect } from "react";
import DashboardSidebar from "./DashboardSidebar";
import { useLayoutCtx } from "./LayoutContext";

const DasboardContent: React.FC<
  PropsWithChildren & {
    sidebar?: React.ReactNode;
    sidebarView?: boolean;
  }
> = ({ children, sidebar, sidebarView }) => {
  const { sidebar: sidebarViewActual, setSidebar } = useLayoutCtx();

  useEffect(() => {
    if (sidebarView !== undefined) {
      setSidebar(sidebarView);
    }
  }, [sidebarView]);

  return (
    <>
      {sidebarViewActual ? (
        <DashboardSidebar>{sidebar || null}</DashboardSidebar>
      ) : null}
      <Content>{children}</Content>
    </>
  );
};

export default DasboardContent;
