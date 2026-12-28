"use client";
import { Button, ButtonProps } from "@mui/material";
import { Tip } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { useRouter } from "@/core/navigation/useRouter";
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

  useHotkeys(shortcut || "", (e) => {
    if (shortcut) {
      e.preventDefault();
      router.push(href);
    }
  });

  return (
    <Tip title={shortcut && hasKeyboard ? formatShortcut(shortcut) : ""}>
      <Button component={Link} href={href} {...rest}>
        {children}
      </Button>
    </Tip>
  );
};
