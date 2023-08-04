"use client";
import SidebarButton from "@/layout/SidebarButton";
import SidebarLink from "@/layout/SidebarLink";
import { Divider, List, ListItem, ListItemText } from "@mui/material";
import {
  useCompanyStateAPI,
  useFYWatch,
  useSyncAPI,
  useSyncStateAPI,
} from "../api";
import { useCreateAccountModal } from "../api/account";
import { useCreateGroupModal } from "../api/group";
import { useCreateLedgerModal } from "../api/ledger";

const CreateAccount = () => {
  const { open, content } = useCreateAccountModal();
  return (
    <>
      <SidebarButton title="Create Account" shortcut="shift+a" onClick={open} />
      {content}
    </>
  );
};
const CreateLedger = () => {
  const { open, content } = useCreateLedgerModal();
  return (
    <>
      <SidebarButton title="Create Ledger" shortcut="shift+b" onClick={open} />
      {content}
    </>
  );
};
const CreateGroup = () => {
  const { open, content } = useCreateGroupModal();
  return (
    <>
      <SidebarButton title="Create Group" shortcut="shift+g" onClick={open} />
      {content}
    </>
  );
};

const Sync = () => {
  const { synced } = useSyncStateAPI();
  const sync = useSyncAPI();

  return synced ? null : (
    <>
      <SidebarButton
        title="Sync Data"
        shortcut="shift+s"
        onClick={async () => await sync()}
      />
    </>
  );
};

export const CompanySidebar = () => {
  const fy = useFYWatch();
  const { getAtom } = useCompanyStateAPI();
  const company = getAtom(fy.companyId);
  return (
    <List disablePadding>
      <ListItem>
        <ListItemText
          primary={company?.name}
          primaryTypographyProps={{
            variant: "h6",
          }}
          secondary={fy?.name}
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </ListItem>
      <Divider flexItem />
      <SidebarLink
        href={"/company/" + fy?.id}
        title={"Dashboard"}
        shortcut="shift+1"
      />
      <CreateAccount />
      <CreateLedger />
      <CreateGroup />
      {/* <SidebarLink
        href={"/company/" + fy?.id + "/report"}
        title={"Report"}
        shortcut="shift+2"
      /> */}
      {/* <SidebarLink
        href={"/company/" + fy.id + "/report-pdf"}
        title={"PDF Report"}
        shortcut="shift+3"
      /> */}
      <Sync />

      {/* <Divider flexItem />
      <CreateAccount />
      <CreateLedger />
      <CreateGroup /> */}
      <div style={{ flexGrow: 1 }}></div>
      <SidebarLink href={"/"} title={"Exit Company"} shortcut={"ctrl+q"} />
    </List>
  );
};
