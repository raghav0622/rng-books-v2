"use client";
import {
  ListItem,
  ListItemButton,
  ListItemText,
  ListItemTextProps,
} from "@mui/material";

type SidebarProps = {
  onClick?: () => Promise<void> | void;
} & ListItemTextProps;

const SidebarButton: React.FC<SidebarProps> = ({ onClick, ...rest }) => {
  return (
    <ListItem disablePadding>
      <ListItemButton onClick={onClick}>
        <ListItemText {...rest} />
      </ListItemButton>
    </ListItem>
  );
};

export default SidebarButton;
