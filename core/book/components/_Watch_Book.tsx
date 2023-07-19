"use client";

import { ConfirmPasswordModal } from "@/core/auth";
import { WatchBookOrGroup } from "@/core/common";
import { currency } from "@/schema-utils";
import { Edit, Lock, LockOpen } from "@mui/icons-material";
import DeleteIcon from "@mui/icons-material/Delete";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import {
  Button,
  Card,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import * as React from "react";
import { useBookAPI, useBookState } from "../_api";
import { Book } from "../_schema";
import { useUpdateBookModal } from "./_Modal_Update";

const MobileMenu: React.FC<{ book: Book }> = ({ book }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const { removeBook } = useBookAPI();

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
        <Link
          href={"/company/" + book.companyFYId + "/book/" + book.id}
          legacyBehavior
        >
          <MenuItem
            onClick={async () => {
              handleClose();
            }}
          >
            View Book
          </MenuItem>
        </Link>
        <MenuItem
          onClick={async () => {
            removeBook(book.id);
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
  const { removeBook, toggleBookLock } = useBookAPI();
  const { getBook } = useBookState();
  if (watch.recordType === "group") return null;

  const book = getBook(watch.id);
  const { open, content } = useUpdateBookModal(book);

  return (
    <Card
      sx={{
        borderColor: "primary.light",
        borderWidth: "0.5px",
        borderStyle: "solid",
        p: 2,
      }}
    >
      <Stack gap={2}>
        <Stack>
          <Typography variant="h6" noWrap>
            {watch.name}
          </Typography>
          <Typography variant="body1" noWrap>
            {currency(watch.balance, true)}
          </Typography>
        </Stack>

        <Stack direction="row" sx={{ gap: 0.5 }}>
          <Button
            size="small"
            sx={{ minWidth: 0 }}
            href={"/company/" + book.companyFYId + "/book/" + watch.id}
            LinkComponent={Link}
          >
            View
          </Button>
          <div style={{ flexGrow: 1 }} />

          <IconButton
            color="info"
            size="small"
            onClick={() => toggleBookLock(book.id)}
          >
            {book.locked ? (
              <Lock fontSize="inherit" />
            ) : (
              <LockOpen fontSize="inherit" />
            )}
          </IconButton>

          <IconButton color="info" size="small" onClick={open}>
            <Edit fontSize="inherit" />
          </IconButton>
          {content}
          <ConfirmPasswordModal onSuccess={() => removeBook(book.id)}>
            {(open) => (
              <IconButton color="error" size="small" onClick={open}>
                <DeleteIcon fontSize="inherit" />
              </IconButton>
            )}
          </ConfirmPasswordModal>
        </Stack>
      </Stack>
    </Card>
  );
};
