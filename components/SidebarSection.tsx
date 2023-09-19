"use client";
import List from "@mui/material/List";
import ListSubheader from "@mui/material/ListSubheader";
import { PropsWithChildren } from "react";

const SidebarSection: React.FC<
  PropsWithChildren<{
    title?: string;
  }>
> = ({ title, children }) => {
  return (
    <List
      dense
      subheader={
        title ? (
          <ListSubheader sx={{ fontWeight: 700 }}>{title}</ListSubheader>
        ) : undefined
      }
    >
      {children}
    </List>
  );
};

export default SidebarSection;
