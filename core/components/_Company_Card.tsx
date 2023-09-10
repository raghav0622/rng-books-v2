"use client";

import { Button, Card, CardContent, Stack, Typography } from "@mui/material";

import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { Company, useDeleteCompany } from "../api";
import { FYLinkCard } from "./_Card_Company_FY";
import { useUpdateCompanyModal } from "./_Company_UpdateModal";
import { useInitiateFYModal } from "./_Modal_InitiateFy";

const InitiateFYModal: React.FC<{ company: Company }> = ({ company }) => {
  const { content: fyModal, open: openFYModal } = useInitiateFYModal(company);

  return (
    <>
      <Button onClick={openFYModal}>Initiate FY</Button> {fyModal}
    </>
  );
};

export const CompanyCard: React.FC<{
  company: Company;
}> = ({ company }) => {
  const { content, open } = useUpdateCompanyModal(company);
  const deleteCompany = useDeleteCompany();
  return (
    <Card sx={{ boxShadow: 6 }}>
      <CardContent>
        <Grid container gap={2}>
          <Grid
            xs={12}
            sx={{
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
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
              <InitiateFYModal company={company} />
              <Button onClick={open}>Edit</Button> {content}
              {/* <Button onClick={async () => await deleteCompany(company.id)}>
                Delete
              </Button> */}
            </Stack>
          </Grid>

          {company.fy.length > 0 ? (
            <Grid xs={12}>
              <div>
                <Grid container>
                  {company.fy.map((fy) => {
                    return (
                      <Grid xs={12} md={4} lg={2} key={"fylink+" + fy.id}>
                        <FYLinkCard fyLink={fy} />
                      </Grid>
                    );
                  })}
                </Grid>
              </div>
            </Grid>
          ) : null}
        </Grid>
      </CardContent>
    </Card>
  );
};
