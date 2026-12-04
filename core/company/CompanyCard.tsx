"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import {
  Alert,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  Typography,
} from "@mui/material";

import Link from "next/link";
import { useState } from "react";
import {
  Company,
  FYLink,
  useAddFYModal,
  useCarryForwardYear,
  useDeleteFYLink,
  useUpdateCompanyModal,
} from "..";
import { ConfirmPasswordModal } from "../auth/_Modal_User_ConfirmPassword";

export const FYLinkCard: React.FC<{
  fyLink: FYLink;
}> = ({ fyLink }) => {
  const deleteFy = useDeleteFYLink(fyLink);
  return (
    <Card sx={{ height: "100%" }}>
      <CardActionArea component={Link} href={"/company/" + fyLink.id} sx={{ p: 0.5 }}>
        <CardContent>
          <Typography variant="overline" color="text.secondary">
            Financial year
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h6">{fyLink.name}</Typography>
            {fyLink.locked ? (
              <Chip size="small" label="Locked" color="warning" />
            ) : null}
          </Stack>
          <Typography variant="body2" color="primary" sx={{ mt: 1 }}>
            Open books
          </Typography>
        </CardContent>
      </CardActionArea>
      <ConfirmPasswordModal onSuccess={async () => await deleteFy()}>
        {(open) => (
          <Button size="small" color="error" onClick={open} sx={{ m: 1 }}>
            Delete year
          </Button>
        )}
      </ConfirmPasswordModal>
    </Card>
  );
};

export const CompanyCard: React.FC<{
  company: Company;
}> = ({ company }) => {
  const { content, open } = useUpdateCompanyModal(company);
  const { content: fyModal, open: openFYModal } = useAddFYModal(company);
  const carryForward = useCarryForwardYear();
  const years = company.fy ?? [];
  const latest = [...years].sort(
    (left, right) =>
      fireDate(left.fyEnd).getTime() - fireDate(right.fyEnd).getTime()
  )[years.length - 1];
  const nextName = latest
    ? fireDate(latest.fyStart).getFullYear() +
      1 +
      "-" +
      String(fireDate(latest.fyStart).getFullYear() + 2).slice(-2)
    : "";
  const [carryOpen, setCarryOpen] = useState(false);
  const [carryError, setCarryError] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);

  return (
    <Card>
      <CardContent sx={{ p: 3 }}>
        <Stack gap={2.5}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ sm: "flex-start" }}
          >
            <Stack spacing={1} sx={{ flex: 1 }}>
              <Typography variant="h5">{company.name}</Typography>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                <Chip size="small" label={`PAN ${company.panCard}`} />
              </Stack>
            </Stack>
            <Stack direction="row" spacing={1}>
              {years.length === 0 ? (
                <Button variant="contained" size="small" onClick={openFYModal}>
                  Add year
                </Button>
              ) : (
                <Button
                  variant="contained"
                  size="small"
                  onClick={() => {
                    setCarryError(null);
                    setCarryOpen(true);
                  }}
                >
                  New year
                </Button>
              )}
              <Button variant="outlined" size="small" onClick={open}>
                Edit
              </Button>
              {fyModal}
              {content}
              <Dialog open={carryOpen} onClose={() => setCarryOpen(false)} fullWidth>
                <DialogTitle>Start {nextName}</DialogTitle>
                <DialogContent>
                  <Stack spacing={2} sx={{ pt: 1 }}>
                    <Typography color="text.secondary">
                      {latest?.name} stays as it is and is only locked. Its
                      accounts, ledgers, groups, and closing balances are
                      copied into {nextName} as the opening balances. Old
                      entries are not edited or deleted.
                    </Typography>
                    {carryError ? (
                      <Alert severity="warning">{carryError}</Alert>
                    ) : null}
                  </Stack>
                </DialogContent>
                <DialogActions>
                  <Button onClick={() => setCarryOpen(false)} disabled={carrying}>
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    disabled={carrying}
                    onClick={async () => {
                      setCarrying(true);
                      setCarryError(null);
                      try {
                        await carryForward(company);
                        setCarryOpen(false);
                      } catch (err) {
                        setCarryError(
                          err instanceof APIError
                            ? err.message
                            : "The new year could not be created."
                        );
                      } finally {
                        setCarrying(false);
                      }
                    }}
                  >
                    Lock and carry forward
                  </Button>
                </DialogActions>
              </Dialog>
            </Stack>
          </Stack>
          {years.length > 0 ? (
            <Grid container spacing={2}>
              {years.map((fy) => {
                return (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={"fylink+" + fy.id}>
                    <FYLinkCard fyLink={fy} />
                  </Grid>
                );
              })}
            </Grid>
          ) : (
            <Typography color="text.secondary">
              No financial year yet. Add a year before posting entries.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};
