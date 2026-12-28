"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { Add, ArrowForward, DeleteOutline, EditOutlined, EventBusyOutlined, LockOpenOutlined, LockOutlined, MoreVert } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  MenuItem,
} from "@mui/material";
import { Box, Dialog, IconButton, Menu, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { useState } from "react";
import {
  Company,
  FYLink,
  useAddFYModal,
  useCarryForwardYear,
  useDeleteCompany,
  useDeleteFYLink,
  useUpdateCompanyModal,
  useYearLock,
} from "..";
import { ConfirmPasswordModal } from "../auth/_Modal_User_ConfirmPassword";
import { BackupButton, CloudBackupsButton } from "../backup/BackupUI";
import { Monogram } from "@/components/Monogram";
import { yearsOf } from "./lastYear";

function DeleteYearRow({ year }: { year: FYLink }) {
  const deleteYear = useDeleteFYLink(year);
  return (
    <Stack direction="row" alignItems="center" sx={{ py: 0.5, "& + &": { borderTop: "1px solid #F0EDE7" } }}>
      <Typography sx={{ flex: 1, fontWeight: 600, fontSize: 14 }}>
        FY {year.name}
        {year.locked ? <Typography component="span" sx={{ fontSize: 12, color: "text.secondary" }}> · closed</Typography> : null}
      </Typography>
      <ConfirmPasswordModal
        title={`Delete FY ${year.name} and all its entries?`}
        note="Download a backup first if you may need it: this cannot be undone."
        onSuccess={async () => await deleteYear()}
      >
        {(open) => (
          <Button size="small" color="error" startIcon={<DeleteOutline />} onClick={open}>
            Delete
          </Button>
        )}
      </ConfirmPasswordModal>
    </Stack>
  );
}

/** One company on one line: who it is, its years to open, and what can be done with it. */
export function CompanyRow({ company }: { company: Company }) {
  const { content: editModal, open: openEdit } = useUpdateCompanyModal(company);
  const { content: yearModal, open: openYear } = useAddFYModal(company);
  const carryForward = useCarryForwardYear();
  const deleteCompany = useDeleteCompany();
  const [latest, ...older] = yearsOf(company);
  const count = (company.fy ?? []).length;
  const start = latest ? fireDate(latest.fyStart).getFullYear() + 1 : 0;
  const nextName = latest ? `${start}-${String(start + 1).slice(-2)}` : "";
  const ended = !!latest && fireDate(latest.fyEnd) < new Date();
  const [menuAt, setMenuAt] = useState<HTMLElement | null>(null);
  const [yearsOpen, setYearsOpen] = useState(false);
  const [carryOpen, setCarryOpen] = useState(false);
  const [carryError, setCarryError] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);
  const setYearLock = useYearLock();
  const [lockError, setLockError] = useState<string | null>(null);
  const pick = (action: () => void) => () => {
    setMenuAt(null);
    action();
  };

  const startNext = () => {
    if (!latest) return openYear();
    setCarryError(null);
    setCarryOpen(true);
  };
  const addYear = (
    <Button size="small" variant={latest ? "text" : "contained"} startIcon={<Add />} sx={{ whiteSpace: "nowrap" }} onClick={startNext}>
      {latest ? nextName : "Add year"}
    </Button>
  );

  return (
    <Box
      sx={{
        display: "grid",
        alignItems: "center",
        columnGap: 1.5,
        rowGap: 1,
        px: { xs: 1.25, sm: 2 },
        py: { xs: 1.25, md: 1.2 },
        gridTemplateColumns: { xs: "minmax(0, 1fr) auto", md: "minmax(200px, 300px) minmax(0, 1fr) auto", lg: "minmax(200px, 380px) minmax(0, 1fr) auto" },
        gridTemplateAreas: { xs: '"who tools" "years years"', md: '"who years tools"' },
        "& + &": { borderTop: "1px solid #ECE9E3" },
        "&:hover": { bgcolor: "#FAF9F7" },
      }}
    >
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ gridArea: "who", minWidth: 0 }}>
        <Monogram name={company.name} size={38} />
        <Box sx={{ minWidth: 0 }}>
          {/* A long name takes a second line on a phone, one line elsewhere. */}
          <Typography
            title={company.name}
            sx={{ fontWeight: 650, fontSize: 15.5, letterSpacing: "-0.01em", lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: { xs: 2, md: 1 }, overflowWrap: "anywhere" }}
          >
            {company.name}
          </Typography>
          <Typography noWrap sx={{ fontSize: 12.5, color: "text.secondary" }}>PAN {company.panCard}</Typography>
        </Box>
      </Stack>

      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ gridArea: "years" }}>
        {latest ? (
          <>
            <Button
              component={Link}
              href={"/company/" + latest.id}
              variant="outlined"
              size="small"
              endIcon={latest.locked ? <LockOutlined /> : <ArrowForward />}
              sx={{ minHeight: { xs: 38, md: 32 }, fontWeight: 700, "& .MuiButton-endIcon": { color: latest.locked ? "text.disabled" : "secondary.main" } }}
            >
              {latest.name}
            </Button>
            {latest.locked ? null : (
              <Button component={Link} href={`/company/${latest.id}?do=entry`} variant="outlined" size="small" startIcon={<Add />} sx={{ minHeight: { xs: 38, md: 32 }, whiteSpace: "nowrap", "& .MuiButton-startIcon": { mr: "5px", color: "secondary.main" } }}>
                New entry
              </Button>
            )}
            {older.map((year) => (
              <Button
                key={year.id}
                component={Link}
                href={"/company/" + year.id}
                title={year.locked ? "Closed year" : undefined}
                variant="outlined"
                size="small"
                endIcon={year.locked ? <LockOutlined /> : undefined}
                sx={{ minHeight: { xs: 38, md: 32 }, color: "text.secondary", "& .MuiButton-endIcon": { ml: "5px", color: "text.disabled" }, "& .MuiButton-endIcon > svg": { fontSize: 14 } }}
              >
                {year.name}
              </Button>
            ))}
          </>
        ) : (
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>No year yet. Add one to start posting.</Typography>
        )}
        {/* Phones: only when it is time for it; before that it is in the ⋮ menu. */}
        {!latest || ended ? <Box sx={{ display: { xs: "block", md: "none" } }}>{addYear}</Box> : null}
      </Stack>

      <Stack direction="row" alignItems="center" gap={0.75} sx={{ gridArea: "tools", "& .MuiIconButton-root": { width: { xs: 38, md: 32 }, height: { xs: 38, md: 32 } } }}>
        <Box sx={{ display: { xs: "none", md: "block" } }}>{addYear}</Box>
        <BackupButton company={company} />
        <CloudBackupsButton company={company} />
        <Tip title="More">
          <IconButton size="small" aria-label={`More for ${company.name}`} onClick={(event) => setMenuAt(event.currentTarget)}>
            <MoreVert fontSize="small" />
          </IconButton>
        </Tip>
      </Stack>

      <ConfirmPasswordModal
        title={`Delete ${company.name}${count ? ` and its ${count} ${count === 1 ? "year" : "years"}` : ""}?`}
        note="Download a backup first if you may need it: this cannot be undone."
        onSuccess={async () => {
          await deleteCompany(company.id);
        }}
      >
        {(openDelete) => (
          <Menu anchorEl={menuAt} open={!!menuAt} onClose={() => setMenuAt(null)}>
            <MenuItem onClick={pick(openEdit)}>
              <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>Edit name or PAN
            </MenuItem>
            {latest && !ended ? (
              <MenuItem onClick={pick(startNext)} sx={{ display: { md: "none" } }}>
                <ListItemIcon><Add fontSize="small" /></ListItemIcon>Start {nextName}
              </MenuItem>
            ) : null}
            {latest ? (
              <MenuItem
                onClick={pick(() => {
                  setYearLock(company.id, latest.id, !latest.locked).catch((err) =>
                    setLockError(err instanceof APIError ? err.message : "The year could not be changed. Check the connection and try again.")
                  );
                })}
              >
                <ListItemIcon>{latest.locked ? <LockOpenOutlined fontSize="small" /> : <LockOutlined fontSize="small" />}</ListItemIcon>
                {latest.locked ? "Unlock" : "Lock"} {latest.name}
              </MenuItem>
            ) : null}
            {count ? (
              <MenuItem onClick={pick(() => setYearsOpen(true))}>
                <ListItemIcon><EventBusyOutlined fontSize="small" /></ListItemIcon>Delete a year…
              </MenuItem>
            ) : null}
            <MenuItem onClick={pick(openDelete)} sx={{ color: "error.main" }}>
              <ListItemIcon sx={{ color: "inherit" }}><DeleteOutline fontSize="small" /></ListItemIcon>Delete company…
            </MenuItem>
          </Menu>
        )}
      </ConfirmPasswordModal>
      <Dialog open={!!lockError} onClose={() => setLockError(null)}>
        <DialogContent>{lockError}</DialogContent>
        <DialogActions>
          <Button onClick={() => setLockError(null)}>Close</Button>
        </DialogActions>
      </Dialog>
      {yearModal}
      {editModal}

      <Dialog open={yearsOpen} onClose={() => setYearsOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Delete a year of {company.name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Its books and entries are deleted for good. You will be asked for your password.
          </Typography>
          {yearsOf(company).map((year) => <DeleteYearRow key={year.id} year={year} />)}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setYearsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={carryOpen} onClose={() => setCarryOpen(false)} fullWidth>
        <DialogTitle>Start {nextName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {latest?.locked
                ? `Accounts, ledgers, groups and closing balances of ${latest.name} are copied into ${nextName} as the opening balances. After this ${latest.name} can never be unlocked.`
                : `First lock ${latest?.name}: ${nextName} starts from its closing balances, so they must not change any more. Finish its entries and Check books before this.`}
            </Typography>
            {carryError ? <Alert severity="warning">{carryError}</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCarryOpen(false)} disabled={carrying}>Cancel</Button>
          <Button
            variant="contained"
            disabled={carrying}
            onClick={async () => {
              setCarrying(true);
              setCarryError(null);
              try {
                if (latest && !latest.locked) {
                  await setYearLock(company.id, latest.id, true);
                } else {
                  await carryForward(company);
                  setCarryOpen(false);
                }
              } catch (err) {
                setCarryError(err instanceof APIError ? err.message : "The new year could not be created.");
              } finally {
                setCarrying(false);
              }
            }}
          >
            {latest?.locked ? `Start ${nextName}` : `Lock ${latest?.name}`}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
