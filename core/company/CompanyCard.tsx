"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { Add, ArrowForward, DeleteOutline, EditOutlined, LockOutlined } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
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
  useDeleteCompany,
  useUpdateCompanyModal,
} from "..";
import { ConfirmPasswordModal } from "../auth/_Modal_User_ConfirmPassword";
import { BackupButton, CloudBackupsButton } from "../backup/BackupUI";

export const FYLinkCard: React.FC<{
  fyLink: FYLink;
  latest?: boolean;
}> = ({ fyLink, latest }) => {
  const deleteFy = useDeleteFYLink(fyLink);
  return (
    <Box
      sx={{
        position: "relative",
        borderRadius: 3,
        border: 1,
        borderColor: latest ? "transparent" : "divider",
        color: "text.primary",
        background: latest
          ? "#F4F4F5"
          : "#fff",
        boxShadow: latest ? "0 10px 24px -12px rgba(0,0,0,.35)" : "none",
        transition: "transform .15s, box-shadow .15s, border-color .15s",
        "&:hover": {
          transform: "translateY(-2px)",
          borderColor: latest ? "transparent" : "primary.light",
          boxShadow: "0 12px 26px -14px rgba(0,0,0,.2)",
        },
        "&:hover .fy-del": { opacity: 1 },
      }}
    >
      <ButtonBase
        component={Link}
        href={"/company/" + fyLink.id}
        sx={{ display: "block", width: "100%", textAlign: "left", borderRadius: 3, px: 1.5, py: 1.1 }}
      >
        <Typography sx={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", opacity: latest ? 0.75 : 0.6 }}>
          {fyLink.locked ? "Closed year" : "Financial year"}
        </Typography>
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.3 }}>{fyLink.name}</Typography>
          {fyLink.locked ? <LockOutlined sx={{ fontSize: 15, opacity: 0.7 }} /> : null}
          <Box sx={{ flex: 1 }} />
          <ArrowForward sx={{ fontSize: 17, opacity: 0.7 }} />
        </Stack>
      </ButtonBase>
      <ConfirmPasswordModal onSuccess={async () => await deleteFy()}>
        {(open) => (
          <Tooltip title="Delete year">
            <IconButton
              className="fy-del"
              size="small"
              onClick={open}
              sx={{
                position: "absolute",
                top: 4,
                right: 4,
                opacity: { xs: 0.6, md: 0 },
                transition: "opacity .15s",
                color: "error.main",
                "& svg": { fontSize: 16 },
              }}
            >
              <DeleteOutline />
            </IconButton>
          </Tooltip>
        )}
      </ConfirmPasswordModal>
    </Box>
  );
};

export const CompanyCard: React.FC<{
  company: Company;
}> = ({ company }) => {
  const { content, open } = useUpdateCompanyModal(company);
  const { content: fyModal, open: openFYModal } = useAddFYModal(company);
  const carryForward = useCarryForwardYear();
  const deleteCompany = useDeleteCompany();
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
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ p: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
        <Stack gap={1.5}>
          {/* Buttons drop under the name when the card is narrow (phones). */}
          <Stack direction="row" columnGap={1.5} rowGap={1} alignItems="center" sx={{ flexWrap: "wrap" }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                flexShrink: 0,
                borderRadius: 3,
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: 18,
                color: "primary.main",
                bgcolor: "action.selected",
              }}
            >
              {company.name?.[0]?.toUpperCase()}
            </Box>
            <Box sx={{ flex: "1 1 150px", minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 800, fontSize: { xs: 16, sm: 18 }, letterSpacing: -0.3 }}>
                {company.name}
              </Typography>
              <Typography noWrap sx={{ fontSize: 12.5, color: "text.secondary", fontWeight: 600 }}>
                PAN {company.panCard} · {years.length} {years.length === 1 ? "year" : "years"}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0, ml: "auto" }}>
              {years.length === 0 ? (
                <Button variant="contained" size="small" onClick={openFYModal}>
                  Add year
                </Button>
              ) : (
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<Add />}
                  onClick={() => {
                    setCarryError(null);
                    setCarryOpen(true);
                  }}
                >
                  New year
                </Button>
              )}
              <BackupButton company={company} />
              <CloudBackupsButton company={company} />
              <Tooltip title="Edit company">
                <IconButton size="small" onClick={open} sx={{ border: 1, borderColor: "divider" }}>
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
              <ConfirmPasswordModal
                description={`Delete ${company.name}${years.length ? ` and its ${years.length} ${years.length === 1 ? "year" : "years"}` : ""}? Download a backup first if you may need it: this cannot be undone.`}
                onSuccess={async () => {
                  await deleteCompany(company.id);
                }}
              >
                {(openDelete) => (
                  <Tooltip title="Delete company">
                    <IconButton
                      size="small"
                      aria-label="Delete company"
                      onClick={openDelete}
                      sx={{ border: 1, borderColor: "divider", color: "error.main" }}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </ConfirmPasswordModal>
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
            <Box
              sx={{
                display: "grid",
                gap: 1,
                gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))",
              }}
            >
              {[...years]
                .sort((a, b) => fireDate(b.fyEnd).getTime() - fireDate(a.fyEnd).getTime())
                .map((fy) => (
                  <FYLinkCard key={"fylink+" + fy.id} fyLink={fy} latest={fy.id === latest?.id} />
                ))}
            </Box>
          ) : (
            <Typography color="text.secondary" variant="body2">
              No financial year yet. Add a year before posting entries.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};
