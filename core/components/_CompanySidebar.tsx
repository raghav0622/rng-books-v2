"use client";
import { useCreateLedgerModal } from "@/core/api/book";
import { useSyncAPI } from "@/core/api/fy";
import { useCreateGroupModal } from "@/core/api/group";
import { useCompanyState, useFYState, useSyncedState } from "@/core/api/state";
import { useCreateAccountModal } from "@/core/book/components/_Modal_Create_Account";
import SidebarButton from "@/layout/SidebarButton";
import SidebarLink from "@/layout/SidebarLink";
import { Divider, List, ListItem, ListItemText } from "@mui/material";

const CreateAccount = () => {
  const { open, content } = useCreateAccountModal();

  return (
    <>
      <SidebarButton title="Create Account" shortcut="shift+4" onClick={open} />
      {content}
    </>
  );
};
const CreateLedger = () => {
  const { open, content } = useCreateLedgerModal();

  return (
    <>
      <SidebarButton title="Create Ledger" shortcut="shift+5" onClick={open} />
      {content}
    </>
  );
};

const CreateGroup = () => {
  const { open, content } = useCreateGroupModal();

  return (
    <>
      <SidebarButton title="Create Group" shortcut="shift+6" onClick={open} />
      {content}
    </>
  );
};

const Sync = () => {
  const { synced } = useSyncedState();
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
  const fy = useFYState();
  const { company } = useCompanyState();
  return (
    <List disablePadding>
      <ListItem>
        <ListItemText
          primary={company.name}
          primaryTypographyProps={{
            variant: "h6",
          }}
          secondary={fy.name}
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </ListItem>
      <Divider flexItem />
      <SidebarLink
        href={"/company/" + fy.id}
        title={"Dashboard"}
        shortcut="shift+1"
      />
      <SidebarLink
        href={"/company/" + fy.id + "/report"}
        title={"Report"}
        shortcut="shift+p"
      />
      <SidebarLink
        href={"/company/" + fy.id + "/wall"}
        title={"Wall of Books"}
        shortcut="shift+2"
      />
      <SidebarLink
        href={"/company/" + fy.id + "/capital"}
        title={"Capital Account"}
        shortcut="shift+3"
      />
      <Sync />

      <Divider flexItem />
      <CreateAccount />
      <CreateLedger />
      <CreateGroup />
      {/* <SidebarLink
        href={fyPath + "/report"}
        title={"Report - " + company.name}
      />
      <Divider flexItem sx={{ my: 1 }} color="primary.main" />
      <NestedList title={"Quick Actions"}>
        {bookModal}
        <ListItem disablePadding onClick={openBookModal}>
          <ListItemButton>
            <ListItemText primary={"Create Book"} />
          </ListItemButton>
        </ListItem>
        {groupModal}
        <ListItem disablePadding onClick={openGroupModal}>
          <ListItemButton>
            <ListItemText primary={"Create Group"} />
          </ListItemButton>
        </ListItem>
      </NestedList>
      <Divider flexItem sx={{ my: 1 }} color="primary.main" />
      {booksWithoutGroup.length > 0 ? (
        <>
          <NestedList title={"Solo Riders"}>
            {booksWithoutGroup.map((book) =>
              book.recordType === "book" ? (
                <SidebarLink
                  key={book.id + "soloriders"}
                  href={fyPath + "/book/" + book.id}
                  title={book.name}
                />
              ) : null
            )}
          </NestedList>
          <Divider flexItem sx={{ my: 1 }} color="primary.main" />
        </>
      ) : null}
      {capital.watch.length > 0 ? (
        <>
          <NestedList title={"Capital Account"}>
            {capital.watch.map((watchh) =>
              watchh.recordType === "book" ? (
                <SidebarLink
                  key={watchh.id + "capital"}
                  href={fyPath + "/book/" + watchh.id}
                  title={watchh.name}
                />
              ) : null
            )}
          </NestedList>
          <Divider flexItem sx={{ my: 1 }} color="primary.main" />
        </>
      ) : null}

      {groupsWithoutGroup.length > 0
        ? groupsWithoutGroup.map(({ id, name, watch }) => {
            return (
              <>
                <NestedList title={name} key={id}>
                  {watch.map((book) =>
                    book.recordType === "book" ? (
                      <SidebarLink
                        key={book.id + "groupswithoutgroups"}
                        href={fyPath + "/book/" + book.id}
                        title={book.name}
                      />
                    ) : null
                  )}
                </NestedList>
                <Divider flexItem sx={{ my: 1 }} color="primary.main" />
              </>
            );
          })
        : null} */}

      <div style={{ flexGrow: 1 }}></div>
      <SidebarLink href={"/admin"} title={"Exit Company"} shortcut={"ctrl+q"} />
    </List>
  );
};
