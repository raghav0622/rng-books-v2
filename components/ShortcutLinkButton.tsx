"use client";
import { Button, ButtonProps, Tooltip } from "@mui/material";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
import { useTransition } from "react";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { formatShortcut } from "./formatShortcut";

export type ShortcutLinkProps = {
  href: string;
  shortcut?: Keys;
  children: React.ReactNode;
} & ButtonProps;

export const ShortcutLinkButton: React.FC<ShortcutLinkProps> = ({
  href,
  shortcut,
  children,
  ...rest
}) => {
  const router = useRouter();
  const hasKeyboard = useHasKeyboard();
  const [, startTransition] = useTransition();

  useHotkeys(shortcut || "", (e) => {
    if (shortcut) {
      e.preventDefault();
      startTransition(() => {
        router.push(href);
      });
    }
  });

  return (
    <Tooltip title={shortcut && hasKeyboard ? formatShortcut(shortcut) : ""}>
      <Button component={Link} href={href} prefetch {...rest}>
        {children}
      </Button>
    </Tooltip>
  );
};
