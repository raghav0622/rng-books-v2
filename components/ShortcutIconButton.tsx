"use client";

import { IconButton, IconButtonProps, Tooltip } from "@mui/material";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "./formatShortcut";
import { ToolbarRow, useInToolbarMenu } from "./ToolbarMenu";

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
  const hasKeyboard = useHasKeyboard();
  const inMenu = useInToolbarMenu();
  useHotkeys(shortcut || "", (e) => {
    (async function () {
      if (typeof shortcut !== "undefined" && typeof onClick !== "undefined") {
        e.preventDefault();
        await onClick();
      }
    })();
  });

  if (inMenu) {
    return <ToolbarRow icon={children} label={title} danger={rest.color === "error"} disabled={rest.disabled} onClick={onClick} />;
  }

  return (
    <Tooltip title={shortcut && hasKeyboard ? `${title} (${formatShortcut(shortcut)})` : title}>
      <IconButton {...rest} onClick={onClick}>
        {children}
      </IconButton>
    </Tooltip>
  );
};
