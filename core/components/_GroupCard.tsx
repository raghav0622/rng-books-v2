import { currency, logicalRender } from "@/schema-utils";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import {
  Card,
  CardContent,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import * as React from "react";
import { Group, useBookState, useGroupAPI } from "../api";
import { ConfirmPasswordModal } from "./_Modal_ConfirmPassword";
import { useUpdateGroupModal } from "./_Modal_Group_Update";
import { WatchCard } from "./_WatchCard";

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
          flex: "0 0 auto",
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
                {g.watch.map((watch) => (
                  <WatchCard
                    watch={
                      watch.recordType === "book"
                        ? getBook(watch.id)
                        : getGroupData(watch.id)
                    }
                    key={"group-section-watch-book" + watch.id}
                  />
                ))}
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>
    );

  return null;
};
