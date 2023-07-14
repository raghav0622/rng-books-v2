"use client";
"use client";

import { Company } from "@/core/schema";
import { Button, Card, CardContent, Stack, Typography } from "@mui/material";

import { CanDeleteCompany, CanInitiateFY, useDeleteCompany } from "@/core/api";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { ComapnyFYLinkCard } from "../company-fy-link/ComapnyFYLinkCard";
import { useInitiateFYModal } from "../fy/InitiateFYModal";
import { useUpdateCompanyModal } from "./UpdateCompanyModal";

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
  const canInitateFY = CanInitiateFY(company);
  const canDelete = CanDeleteCompany(company);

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
              <Typography
                variant="h6"
                textTransform={"uppercase"}
                fontWeight={600}
              >
                {company.name}
              </Typography>
              <div style={{ flexGrow: 1 }} />
              {canInitateFY ? <InitiateFYModal company={company} /> : null}
              <Button onClick={open}>Edit</Button> {content}
              {canDelete ? (
                <Button onClick={async () => await deleteCompany(company.id)}>
                  Delete
                </Button>
              ) : null}
            </Stack>
          </Grid>

          {company.fy.length > 0 ? (
            <Grid xs={12}>
              <div>
                <Grid container>
                  {company.fy.map((fy) => {
                    return (
                      <Grid xs={12} md={4} lg={2} key={"fylink+" + fy.id}>
                        <ComapnyFYLinkCard fyLink={fy} />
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
