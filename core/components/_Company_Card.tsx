"use client";

import {
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  Stack,
  Typography,
} from "@mui/material";

import { CardActionArea, CardActions, CardHeader } from "@mui/material";
import Link from "next/link";
import {
  Company,
  FYLink,
  useAddFYModal,
  useDeleteCompany,
  useDeleteFYLink,
  useUpdateCompanyModal,
} from "../api";
import { ConfirmPasswordModal } from "../api/auth/_Modal_User_ConfirmPassword";

export const FYLinkCard: React.FC<{
  fyLink: FYLink;
}> = ({ fyLink }) => {
  const deleteFy = useDeleteFYLink(fyLink);
  return (
    <Card sx={{ boxShadow: 4 }}>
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

export const CompanyCard: React.FC<{
  company: Company;
}> = ({ company }) => {
  const { content, open } = useUpdateCompanyModal(company);
  const deleteCompany = useDeleteCompany();
  const { content: fyModal, open: openFYModal } = useAddFYModal(company);

  return (
    <Card sx={{ boxShadow: 6 }}>
      <CardContent>
        <Stack gap={2}>
          <Stack direction={"row"} spacing={1}>
            <Stack>
              <Typography variant="h6" my={0} fontWeight={600}>
                {company.name}
              </Typography>
              <Stack direction={"row"} spacing={2}>
                <Typography variant="subtitle2">{company.panCard}</Typography>
                <Typography variant="subtitle2">
                  {company.mobileNumber}
                </Typography>
                <Typography variant="subtitle2">{company.email}</Typography>
              </Stack>
            </Stack>
            <div style={{ flexGrow: 1 }} />
            <Button onClick={openFYModal}>Add New FY</Button> {fyModal}
            <Button onClick={open}>Edit</Button> {content}
            {/* <Button onClick={async () => await deleteCompany(company.id)}>
                Delete
              </Button> */}
          </Stack>
          <Divider flexItem />
          {company.fy.length > 0 ? (
            <Grid container spacing={2}>
              {company.fy.map((fy) => {
                return (
                  <Grid item xs={12} md={4} lg={2} key={"fylink+" + fy.id}>
                    <FYLinkCard fyLink={fy} />
                  </Grid>
                );
              })}
            </Grid>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
};
