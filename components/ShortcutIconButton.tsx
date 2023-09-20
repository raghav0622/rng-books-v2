"use client";

import { IconButton, IconButtonProps, Tooltip } from "@mui/material";
import { Keys, useHotkeys } from "react-hotkeys-hook";

export type ShortcutIconButtonProps = {
  onClick?: () => Promise<void> | void;
  title: string;
  shortcut?: Keys;
  children: React.ReactNode;
} & Omit<IconButtonProps, "onClick">;

export const ShortcutIconButton: React.FC<ShortcutIconButtonProps> = ({
  onClick,
  title,
  shortcut,
  children,
  ...rest
}) => {
  useHotkeys(shortcut || "", (e) => {
    (async function () {
      if (typeof shortcut !== "undefined" && typeof onClick !== "undefined") {
        e.preventDefault();
        await onClick();
      }
    })();
  });

  return (
    <Tooltip title={shortcut ? `${title} (${shortcut})` : title}>
      <IconButton {...rest} onClick={onClick}>
        {children}
      </IconButton>
    </Tooltip>
  );
};
