"use client";
import { Button, ButtonProps, Tooltip } from "@mui/material";
import Link from "next/link";
import { useRouter } from "@/core/navigation/useRouter";
import { useTransition } from "react";
import { Keys, useHotkeys } from "react-hotkeys-hook";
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
    <Tooltip title={shortcut ? formatShortcut(shortcut) : ""}>
      <Button component={Link} href={href} prefetch {...rest}>
        {children}
      </Button>
    </Tooltip>
  );
};
