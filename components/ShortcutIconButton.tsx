"use client";

import { IconButtonProps } from "@mui/material";
import { IconButton, Tip } from "@/components/ui";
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
  const danger = rest.color === "error";
  useHotkeys(shortcut || "", (e) => {
    (async function () {
      if (typeof shortcut !== "undefined" && typeof onClick !== "undefined") {
        e.preventDefault();
        await onClick();
      }
    })();
  });

  if (inMenu) {
    return <ToolbarRow icon={children} label={title} danger={danger} disabled={rest.disabled} onClick={onClick} />;
  }

  return (
    <Tip title={shortcut && hasKeyboard ? `${title} (${formatShortcut(shortcut)})` : title}>
      {/* What deletes stands last and turns red only when pointed at. */}
      <IconButton
        aria-label={title}
        {...rest}
        color={danger ? "info" : rest.color}
        data-danger={danger || undefined}
        onClick={onClick}
        sx={[
          danger && { order: 1, "&:hover, &:focus-visible": { color: "error.main", bgcolor: "error.light" } },
          ...(Array.isArray(rest.sx) ? rest.sx : [rest.sx]),
        ]}
      >
        {children}
      </IconButton>
    </Tip>
  );
};
