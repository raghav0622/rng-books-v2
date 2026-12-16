"use client";

import { Button, ButtonProps, Tooltip } from "@mui/material";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { formatShortcut } from "./formatShortcut";

export type ShortcutButtonProps = {
  onClick?: () => Promise<void> | void;
  title: string;
  shortcut?: Keys;
  children: React.ReactNode;
} & Omit<ButtonProps, "onClick">;

export const ShortcutButton: React.FC<ShortcutButtonProps> = ({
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
    <Tooltip title={shortcut ? `${title} (${formatShortcut(shortcut)})` : title}>
      <Button {...rest} onClick={onClick}>
        {children}
      </Button>
    </Tooltip>
  );
};
