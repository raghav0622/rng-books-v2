"use client";

import {
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardHeader,
} from "@mui/material";

import Link from "next/link";
import { FYLink, useDeleteFYLink } from "../api";
import { ConfirmPasswordModal } from "./_Modal_User_ConfirmPassword";

export const FYLinkCard: React.FC<{
  fyLink: FYLink;
}> = ({ fyLink }) => {
  const deleteFy = useDeleteFYLink(fyLink);
  return (
    <Card>
      <Link href={"/company/" + fyLink.id} legacyBehavior>
        <CardActionArea>
          <CardHeader
            title={fyLink.name}
            titleTypographyProps={{ variant: "h6" }}
          />
        </CardActionArea>
      </Link>
      <CardActions>
        <ConfirmPasswordModal onSuccess={async () => await deleteFy()}>
          {(open) => (
            <Button size="small" onClick={open}>
              Delete
            </Button>
          )}
        </ConfirmPasswordModal>
      </CardActions>
    </Card>
  );
};
