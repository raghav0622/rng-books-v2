"use client";

import { Button, ButtonProps } from "@mui/material";
import { Tip } from "@/components/ui";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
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
  const hasKeyboard = useHasKeyboard();
  useHotkeys(shortcut || "", (e) => {
    (async function () {
      if (typeof shortcut !== "undefined" && typeof onClick !== "undefined") {
        e.preventDefault();
        await onClick();
      }
    })();
  });

  return (
    <Tip title={shortcut && hasKeyboard ? `${title} (${formatShortcut(shortcut)})` : title}>
      <Button {...rest} onClick={onClick}>
        {children}
      </Button>
    </Tip>
  );
};
