"use client";

import { useDeleteFYLink, useToggleLock } from "@/core/api";
import { FYLink } from "@/core/schema";
import {
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardHeader,
} from "@mui/material";

import Link from "next/link";
import { ConfirmPassword } from "../user/_c_ConfirmPassword";

export const ComapnyFYLinkCard: React.FC<{
  fyLink: FYLink;
}> = ({ fyLink }) => {
  const toggle = useToggleLock(fyLink);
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
        <ConfirmPassword
          onSuccess={async () => await toggle(!fyLink.finalizedAndLocked)}
        >
          {(open) => (
            <Button size="small" onClick={open}>
              {fyLink.finalizedAndLocked ? "Unlock" : "Lock"}
            </Button>
          )}
        </ConfirmPassword>
        <ConfirmPassword onSuccess={async () => await deleteFy()}>
          {(open) => (
            <Button size="small" onClick={open}>
              Delete
            </Button>
          )}
        </ConfirmPassword>
      </CardActions>
    </Card>
  );
};
