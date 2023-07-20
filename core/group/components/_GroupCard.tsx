import { BookWatchCard, useBookState } from "@/core/book";
import { currency, logicalRender } from "@/schema-utils";
import {
  Card,
  CardContent,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import { ConfirmPasswordModal } from "@/core/auth";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { Menu, MenuItem } from "@mui/material";
import * as React from "react";
import { useGroupAPI } from "../_api";
import { Group } from "../_schema";
import { useUpdateGroupModal } from "./_Modal_Update";

const MoreMenu: React.FC<{ group: Group }> = ({ group }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };
  const { remove, updateGroup } = useGroupAPI();
  const { content: updateModal, open: openUdpateModal } =
    useUpdateGroupModal(group);

  return (
    <>
      <IconButton onClick={handleClick} aria-label="settings">
        <MoreVertIcon />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <MenuItem onClick={openUdpateModal}>Edit Group</MenuItem>
        {updateModal}
        <ConfirmPasswordModal
          onSuccess={() => {
            remove(group.id);
            handleClose();
          }}
        >
          {(open) => <MenuItem onClick={open}>Delete Group</MenuItem>}
        </ConfirmPasswordModal>
      </Menu>
    </>
  );
};

export const ViewCard_Group: React.FC<{ id: string }> = ({ id }) => {
  const { getGroupData } = useGroupAPI();
  const g = getGroupData(id);
  const { getBook } = useBookState();

  if (g.watch.length > 0)
    return (
      <Card
        sx={{
          borderColor: "primary.light",
          borderWidth: "0.5px",
          flex: "1 1 auto",
          borderStyle: "solid",
          maxWidth: "100%",
        }}
      >
        <CardContent>
          <Stack gap={2}>
            <Stack direction={"row"}>
              <Stack>
                <Typography variant="h6" noWrap>
                  {g.name}
                </Typography>
                <Typography variant="body1" noWrap>
                  {currency(g.balance, true)}
                </Typography>
              </Stack>
              <div style={{ flexGrow: 1 }} />
              {logicalRender(g.editable, <MoreMenu group={g} />)}
            </Stack>

            {logicalRender(
              !!g.watch.length,
              <Stack direction="row" flexWrap="wrap" maxWidth="100%" gap={2}>
                {g.watch.map((watch) => {
                  return watch.recordType === "book" ? (
                    <BookWatchCard
                      book={getBook(watch.id)}
                      key={"group-section-watch-book" + watch.id}
                    />
                  ) : (
                    <ViewCard_Group
                      id={watch.id}
                      key={"group-section-watch-groups" + watch.id}
                    />
                  );
                })}
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>
    );

  return null;
};
