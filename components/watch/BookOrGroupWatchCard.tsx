"use client";

import { currency } from "@/schema-utils";
import { WatchBookOrGroup } from "@/schema/_baseBook&Group";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { Card, CardHeader, IconButton, Menu, MenuItem } from "@mui/material";
import * as React from "react";

const UpdateBookItem: React.FC<{ id: string }> = ({ id }) => {
  // const book = useBookDataStrict()(id);
  // const { open, content } = useUpdateBookModal({ book });
  return (
    <>
      <MenuItem
      // onClick={open}
      >
        Edit Book
      </MenuItem>
      {/* {content} */}
    </>
  );
};

const UpdateGroupItem: React.FC<{ id: string }> = ({ id }) => {
  // const group = useGroupDataStrict()(id);
  // const { open, content } = useUpdateGroupModal({ group });
  return (
    <>
      <MenuItem
      // onClick={open}
      >
        Edit Book
      </MenuItem>
      {/* {content} */}
    </>
  );
};

const MoreMenu: React.FC<{ watch: WatchBookOrGroup }> = ({ watch }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  // const delinkCapital = useDeLinkCapital();
  // const getBookData = useBookDataStrict();
  // const getGroupData = useGroupDataStrict();
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <>
      <IconButton
        aria-haspopup="true"
        aria-expanded={open ? "true" : undefined}
        onClick={handleClick}
        aria-label="settings"
      >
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
        {watch.recordType === "book" ? (
          <>
            <UpdateBookItem id={watch.id} />
            {/* <Link href={fyPath + "/book/" + watch.id} legacyBehavior> */}
            <MenuItem
              onClick={async () => {
                handleClose();
              }}
            >
              View
            </MenuItem>
            {/* </Link> */}
          </>
        ) : (
          <UpdateGroupItem id={watch.id} />
        )}
        {/* {data.capital ? (
          <MenuItem
            onClick={async () => {
              await delinkCapital(watch, true);
              handleClose();
            }}
          >
            Delink From Capital
          </MenuItem>
        ) : null} */}
      </Menu>
    </>
  );
};

export const BookOrGroupWatchCard: React.FC<{
  watch: WatchBookOrGroup;
}> = ({ watch }) => {
  return (
    <Card
      sx={{
        borderColor: "info.main",
        borderWidth: "0.5px",
        borderStyle: "solid",
      }}
    >
      <CardHeader
        title={watch.name}
        titleTypographyProps={{
          variant: "h6",
        }}
        subheader={currency(watch.balance, true)}
        // action={<MoreMenu watch={watch} />}
      />
    </Card>
  );
};
