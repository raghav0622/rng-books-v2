"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import { SidebarButton } from "./SidebarButton";

export type SidebarLinkProps = {
  title: string;
  href: string;
  shortcut?: Keys;
};

export const SidebarLink: React.FC<SidebarLinkProps> = ({
  title,
  href,
  shortcut,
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
    <SidebarButton
      LinkComponent={Link}
      selected={pathname === href}
      title={title}
      shortcut={shortcut}
      href={href}
    />
  );
};
