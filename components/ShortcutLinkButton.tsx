"use client";
import { Button, Tooltip } from "@mui/material";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Keys, useHotkeys } from "react-hotkeys-hook";

type ShortcutLinkProps = {
  href: string;
  shortcut?: Keys;
  children: React.ReactNode;
};

const ShortcutLinkButton: React.FC<ShortcutLinkProps> = ({
  href,
  shortcut,
  children,
}) => {
  const pathname = usePathname();
  const router = useRouter();

  if (shortcut)
    useHotkeys(shortcut, (e) => {
      e.preventDefault();
      router.push(href);
    });

  return (
    <Tooltip title={shortcut ? `${shortcut}` : undefined}>
      <Button component={Link} href={href}>
        {children}
      </Button>
    </Tooltip>
  );
};

export default ShortcutLinkButton;
