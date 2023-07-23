"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Keys, useHotkeys } from "react-hotkeys-hook";
import SidebarButton from "./SidebarButton";

type SidebarLinkProps = {
  title: string;
  href: string;
  shortcut?: Keys;
};

const SidebarLink: React.FC<SidebarLinkProps> = ({ title, href, shortcut }) => {
  const pathname = usePathname();
  const router = useRouter();

  if (shortcut)
    useHotkeys(shortcut, (e) => {
      e.preventDefault();
      router.push(href);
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

export default SidebarLink;
