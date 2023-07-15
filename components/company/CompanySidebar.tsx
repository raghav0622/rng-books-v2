"use client";
import { useCreateBookModal } from "@/components/book/CreateBookModal";
import { useUpdateFYData } from "@/core";
import SidebarButton from "@/layout/SidebarButton";
import SidebarLink from "@/layout/SidebarLink";
import { useCompanyState, useFYState, useSyncedState } from "@/state";
import {
  Divider,
  ListItem,
  ListItemText,
  Stack,
  Typography,
  styled,
} from "@mui/material";
import { useHotkeys } from "react-hotkeys-hook";

const Shortcut = styled("div")(({ theme }) => {
  return {
    fontSize: "70%",
    fontWeight: 600,
    border: `1px solid ${theme.palette.grey[200]}`,
    backgroundColor: "#FFF",
    padding: theme.spacing(0.25, 0.5),
    borderRadius: 7,
    boxShadow: theme.shadows[1],
  };
});

const CreateBook = () => {
  const { open, content } = useCreateBookModal();

  useHotkeys("shift+b", () => {
    open();
  });

  return (
    <>
      <SidebarButton
        disableTypography
        onClick={open}
        primary={
          <Stack direction={"row"} alignItems="center">
            <Typography>Create Book</Typography>
            <div style={{ flex: 1 }} /> <Shortcut>shift + b</Shortcut>
          </Stack>
        }
      />
      {content}
    </>
  );
};

const Sync = () => {
  const [synced, setSynced] = useSyncedState();
  const [fy] = useFYState();
  const update = useUpdateFYData();

  const operation = async () => {
    await update(fy);
    setSynced(true);
  };

  useHotkeys("shift+s", () => {
    (async function () {
      if (!synced) {
        await operation();
      }
    })();
  });

  return synced ? null : (
    <>
      <SidebarButton
        disableTypography
        onClick={async () => await operation()}
        primary={
          <Stack direction={"row"} alignItems="center">
            <Typography>Sync Data</Typography>
            <div style={{ flex: 1 }} /> <Shortcut>shift + s</Shortcut>
          </Stack>
        }
      />
    </>
  );
};

export const CompanySidebar = () => {
  const [fy] = useFYState();
  const [c] = useCompanyState();
  return (
    <>
      <ListItem>
        <ListItemText
          primary={c.name}
          primaryTypographyProps={{
            variant: "h6",
          }}
          secondary={fy.name}
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </ListItem>
      <Divider flexItem />
      <SidebarLink href={"/company/" + fy.id} title={"Dashboard"} />
      <Sync />

      <Divider flexItem />
      <CreateBook />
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

      <SidebarLink href={"/admin"} title={"Exit Company"} />
    </>
  );
};
