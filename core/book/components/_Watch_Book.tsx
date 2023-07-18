"use client";

import { WatchBookOrGroup } from "@/core/common";
import { currency } from "@/schema-utils";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import {
  Button,
  Card,
  CardActions,
  CardHeader,
  IconButton,
  Menu,
  MenuItem,
} from "@mui/material";
import Link from "next/link";
import * as React from "react";
import { useBookAPI, useBookState } from "../_api";

const UpdateBookItem: React.FC<{ id: number }> = ({ id }) => {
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

const UpdateGroupItem: React.FC<{ id: number }> = ({ id }) => {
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
  const { removeBook } = useBookAPI();

  if (watch.recordType === "group") return null;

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
        <UpdateBookItem id={watch.id} />
        {/* <Link href={fyPath + "/book/" + watch.id} legacyBehavior> */}
        {/* </Link> */}
        <MenuItem
          onClick={async () => {
            removeBook(watch.id);
            handleClose();
          }}
        >
          Delete Book
        </MenuItem>
      </Menu>
    </>
  );
};

export const BookWatchCard: React.FC<{
  watch: WatchBookOrGroup;
}> = ({ watch }) => {
  const { getBook: get } = useBookState();
  if (watch.recordType === "group") return null;
  const book = get(watch.id);
  return (
    <Card
      sx={{
        borderColor: "primary.light",
        borderWidth: "0.5px",
        borderStyle: "solid",
      }}
    >
      <CardHeader
        title={watch.name}
        titleTypographyProps={{
          variant: "h6",
          noWrap: true,
        }}
        subheader={currency(watch.balance, true)}
        action={<MoreMenu watch={watch} />}
      />
      <CardActions>
        <Link href={"/company/" + book.companyFYId + "/book/" + watch.id}>
          <Button size="small" variant="contained">
            View
          </Button>
        </Link>
      </CardActions>
    </Card>
  );
};
