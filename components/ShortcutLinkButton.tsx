"use client";
import { Button, ButtonProps, Tooltip } from "@mui/material";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Keys, useHotkeys } from "react-hotkeys-hook";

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
  const pathname = usePathname();
  const router = useRouter();

  useHotkeys(shortcut || "", (e) => {
    if (shortcut) {
      e.preventDefault();
      router.push(href);
    }
  });

  return (
    <Tooltip title={shortcut ? `${shortcut}` : undefined}>
      <Button component={Link} href={href} {...rest}>
        {children}
      </Button>
    </Tooltip>
  );
};
