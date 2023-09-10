"use client";

import { Card, CardActionArea, CardHeader } from "@mui/material";

import Link from "next/link";
import { FYLink, useDeleteFYLink } from "../api";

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
      {/* <CardActions>
        <ConfirmPasswordModal onSuccess={async () => await deleteFy()}>
          {(open) => (
            <Button size="small" onClick={open}>
              Delete
            </Button>
          )}
        </ConfirmPasswordModal>
      </CardActions> */}
    </Card>
  );
};
