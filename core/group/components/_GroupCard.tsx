import { BookWatchCard } from "@/core/book";
import { currency } from "@/schema-utils";
import { Card, CardContent, CardHeader, Grid, IconButton } from "@mui/material";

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

  if (g)
    return (
      <Card sx={{ border: 1, borderColor: "primary.main" }}>
        <CardHeader
          title={g.name}
          titleTypographyProps={{ noWrap: true }}
          subheader={currency(g.balance, true)}
          action={<MoreMenu group={g} />}
        />
        {g.watch.length > 0 ? (
          <CardContent>
            <Grid container spacing={2}>
              {g.watch.map((watch) => {
                return watch.recordType === "book" ? (
                  <Grid
                    item
                    xs={12}
                    lg={3}
                    md={3}
                    key={"group-section-watch-book" + watch.id}
                  >
                    <BookWatchCard watch={watch} />
                  </Grid>
                ) : (
                  <Grid
                    item
                    xs={12}
                    key={"group-section-watch-groups" + watch.id}
                  >
                    <ViewCard_Group id={watch.id} />
                  </Grid>
                );
              })}
            </Grid>
          </CardContent>
        ) : null}
      </Card>
    );

  return null;
};
