"use client";
import {
  ListItemButton,
  ListItemButtonProps,
  Stack,
  Typography,
  styled,
} from "@mui/material";
import { Keys, useHotkeys } from "react-hotkeys-hook";

const Shortcut = styled("div")(({ theme }) => {
  return {
    fontSize: "70%",
    fontWeight: 600,
    border: `1px solid ${theme.palette.grey[200]}`,
    backgroundColor: "#FFF",
    padding: theme.spacing(0.25, 0.5),
    borderRadius: 7,
    boxShadow: theme.shadows[1],
  };
});

type SidebarButtonProps = {
  onClick?: () => Promise<void> | void;
  selected?: boolean;
  title: string;
  shortcut?: Keys;
  href?: string;
} & Pick<ListItemButtonProps, "LinkComponent">;

const SidebarButton: React.FC<SidebarButtonProps> = ({
  onClick,
  title,
  shortcut,
  selected,
  LinkComponent,
  href,
}) => {
  if (typeof shortcut !== "undefined" && typeof onClick !== "undefined")
    useHotkeys(shortcut, (e) => {
      (async function () {
        e.preventDefault();
        await onClick();
      })();
    });

  return typeof LinkComponent !== "undefined" && typeof href !== "undefined" ? (
    <ListItemButton
      onClick={onClick}
      selected={selected}
      sx={{ display: "flex" }}
      LinkComponent={LinkComponent}
      href={href}
      tabIndex={-1}
    >
      <Stack direction={"row"} alignItems="center" flexGrow={1}>
        <Typography>{title}</Typography>
        <div style={{ flex: 1 }} />
        {shortcut ? <Shortcut>{shortcut}</Shortcut> : null}
      </Stack>
    </ListItemButton>
  ) : (
    <ListItemButton
      onClick={onClick}
      selected={selected}
      tabIndex={-1}
      sx={{ display: "flex" }}
    >
      <Stack direction={"row"} alignItems="center" flexGrow={1}>
        <Typography>{title}</Typography>
        <div style={{ flex: 1 }} />
        {shortcut ? <Shortcut>{shortcut}</Shortcut> : null}
      </Stack>
    </ListItemButton>
  );
};

export default SidebarButton;
