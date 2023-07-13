"use client";
import { ListItem, ListItemButton, ListItemText } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";

type SidebarLinkProps = {
  title: string;
  description?: string;
  href: string;
};

const SidebarLink: React.FC<SidebarLinkProps> = ({
  title,
  href,
  description,
}) => {
  const pathname = usePathname();
  return (
    <ListItem disablePadding>
      <Link href={href} legacyBehavior>
        <ListItemButton selected={pathname === href}>
          <ListItemText primary={title} secondary={description} />
        </ListItemButton>
      </Link>
    </ListItem>
  );
};

export default SidebarLink;
