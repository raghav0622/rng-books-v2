"use client";
import { useFYState } from "@/core/state";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import {
  Card,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import * as React from "react";
import { Capital } from "../_schema";
import { ViewCapitalAccountTable } from "./_ViewTable_Capital";

const MoreMenu: React.FC<{ capital: Capital }> = ({ capital }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };
  // const { open: openModal, content } = useUpdateCapitalModal();

  return (
    <>
      <IconButton onClick={handleClick}>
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
        {/* {content} */}
        <MenuItem
          onClick={async () => {
            // openModal();
          }}
        >
          Edit
        </MenuItem>
      </Menu>
    </>
  );
};
export const CapitalSummary = () => {
  const { capital } = useFYState();

  return (
    <Card
      sx={{
        borderColor: "info.main",
        borderWidth: "0.5px",
        borderStyle: "solid",
        p: 2,
      }}
    >
      <Stack gap={2}>
        <Typography variant="h6">Capital Account</Typography>

        <ViewCapitalAccountTable />
      </Stack>
    </Card>
  );
};
