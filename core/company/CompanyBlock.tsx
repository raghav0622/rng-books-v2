"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { Add, ArrowForward, DeleteOutline, EditOutlined, EventBusyOutlined, LockOpenOutlined, LockOutlined, MoreVert, SwapHorizOutlined } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  MenuItem,
} from "@mui/material";
import { Box, ButtonBase, CloseButton, Dialog, IconButton, Menu, Stack, Tip, Typography } from "@/components/ui";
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
import { Block } from "../group/Block";
import { spareColour } from "../group/colours";
import { YEAR_PAGES } from "../layout/yearPages";
import { heading, tokens, tray, trayLine } from "../theme/theme";
import { yearsOf } from "./lastYear";

function DeleteYearRow({ year }: { year: FYLink }) {
  const deleteYear = useDeleteFYLink(year);
  return (
    <Stack direction="row" alignItems="center" sx={{ ...trayLine, pl: 1.25, pr: 0.5, py: 0.5 }}>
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

/** What lies in the block: white, and as many beside each other as their words allow. */
const tile = {
  flex: "1 1 auto",
  display: "inline-flex",
  alignItems: "center",
  gap: 1,
  minHeight: 42,
  px: 1.5,
  borderRadius: "12px",
  bgcolor: "var(--tint)",
  color: tokens.ink,
  fontSize: 14.5,
  fontWeight: 600,
  justifyContent: "center",
  whiteSpace: "nowrap",
  transition: "background-color .15s, box-shadow .15s",
  "& svg": { fontSize: 19, color: tokens.muted },
  "@media (hover: hover)": { "&:hover": { bgcolor: "#fff", boxShadow: "0 0 0 2px #fff, 0 6px 16px -8px rgba(44,40,36,.45)" } },
} as const;
/** The books that were open last, or the newest: this is what one comes for. */
const lead = {
  ...tile,
  ...heading,
  justifyContent: "space-between",
  flexGrow: 3,
  minHeight: 50,
  minWidth: 132,
  px: 1.75,
  borderRadius: "14px",
  fontSize: 21,
  "& svg": { fontSize: 21, color: tokens.muted },
} as const;
const line = { display: "flex", flexWrap: "wrap", gap: "6px" } as const;
const PAGES: typeof YEAR_PAGES = [...YEAR_PAGES.slice(1), { label: "Account to account", section: "transfers", path: "/accounts/transfers", icon: <SwapHorizOutlined /> }];

/** One company in its colour: its years to open, and what can be done with it. Of the one that was open last (`last`) also the pages. */
export function CompanyBlock({ company, last }: { company: Company; last?: FYLink }) {
  const { content: editModal, open: openEdit } = useUpdateCompanyModal(company);
  const { content: yearModal, open: openYear } = useAddFYModal(company);
  const carryForward = useCarryForwardYear();
  const deleteCompany = useDeleteCompany();
  const latest: FYLink | undefined = yearsOf(company)[0];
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
  const main = last ?? latest;
  const others = yearsOf(company).filter((year) => year !== main);
  const entryYear = main?.locked ? others.find((year) => !year.locked) : main;
  /** Phones: only when it is time for it; before that it is in the ⋮ menu. */
  const next = latest ? (
    <ButtonBase onClick={startNext} sx={{ ...tile, bgcolor: "transparent", boxShadow: "inset 0 0 0 1px rgba(44,40,36,.16)", display: { xs: ended ? "inline-flex" : "none", md: "inline-flex" } }}>
      <Add />
      {nextName}
    </ButtonBase>
  ) : null;

  return (
    <Block colour={spareColour(company.name)} aria-label={company.name}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ p: "2px 2px 8px 4px" }}>
        <Monogram name={company.name} size={40} sx={{ bgcolor: "var(--tint)" }} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="h2" title={company.name} sx={{ ...heading, fontSize: { xs: 18, md: 19 }, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
            {company.name}
          </Typography>
          <Typography noWrap sx={{ fontSize: 13, lineHeight: 1.35, color: tokens.inkSoft }}>PAN {company.panCard}</Typography>
        </Box>
        <Stack direction="row" alignItems="center" gap={0.75} sx={{ alignSelf: "flex-start", "& .MuiIconButton-root": { width: 38, height: 38, bgcolor: "var(--tint)", "&:hover": { bgcolor: "#fff" } } }}>
          <BackupButton company={company} />
          <CloudBackupsButton company={company} />
          <Tip title="More">
            <IconButton size="small" aria-label={`More for ${company.name}`} onClick={(event) => setMenuAt(event.currentTarget)} sx={{ borderRadius: "12px", color: tokens.ink }}>
              <MoreVert fontSize="small" />
            </IconButton>
          </Tip>
        </Stack>
      </Stack>

      {main ? (
        <Box sx={{ flex: 1, display: "grid", gap: "6px" }}>
          <Box sx={line}>
            <ButtonBase
              component={Link}
              href={"/company/" + main.id}
              sx={last ? { ...lead, bgcolor: tokens.earth, color: "#fff", "& svg": { fontSize: 21, color: tokens.sand }, "@media (hover: hover)": { "&:hover": { bgcolor: tokens.earthOver } } } : lead}
            >
              {main.name}
              {main.locked ? <LockOutlined titleAccess="Closed year" /> : <ArrowForward />}
            </ButtonBase>
            {entryYear ? (
              <ButtonBase component={Link} href={`/company/${entryYear.id}?do=entry`} sx={{ ...tile, flexGrow: 3, minHeight: 50, borderRadius: "14px", justifyContent: "center", fontSize: 15.5, "& svg": { fontSize: 21, color: tokens.ink } }}>
                <Add />
                New entry{entryYear === main ? "" : ` in ${entryYear.name}`}
              </ButtonBase>
            ) : null}
            {others.map((year) => (
              <ButtonBase key={year.id} component={Link} href={"/company/" + year.id} title={year.locked ? "Closed year" : undefined} sx={tile}>
                {year.name}
                {year.locked ? <LockOutlined sx={{ fontSize: "15px !important" }} /> : null}
              </ButtonBase>
            ))}
            {next}
          </Box>
          {last ? (
            <Box component="nav" aria-label={`Pages of ${company.name} ${last.name}`} sx={line}>
              {PAGES.map((page) => (
                <ButtonBase key={page.section} component={Link} href={`/company/${last.id}${page.path}`} sx={tile}>
                  {page.icon}
                  {page.label}
                </ButtonBase>
              ))}
            </Box>
          ) : null}
        </Box>
      ) : (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ flex: 1, minHeight: 50, pl: 1.5, pr: 0.75, py: 0.5, borderRadius: "14px", bgcolor: "var(--tint)" }}>
          <Typography sx={{ fontSize: 13.5, lineHeight: 1.35, color: tokens.inkSoft }}>No year yet. Add one to start posting.</Typography>
          <Button size="small" variant="contained" startIcon={<Add />} onClick={startNext} sx={{ flexShrink: 0, whiteSpace: "nowrap" }}>
            Add year
          </Button>
        </Stack>
      )}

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
      <Dialog open={!!lockError} onClose={() => setLockError(null)} fullWidth maxWidth="xs">
        <DialogTitle>The year was not changed</DialogTitle>
        <DialogContent>{lockError}</DialogContent>
        <DialogActions>
          <Button onClick={() => setLockError(null)}>Close</Button>
        </DialogActions>
      </Dialog>
      {yearModal}
      {editModal}

      <Dialog open={yearsOpen} onClose={() => setYearsOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          Delete a year
          <Typography variant="body2" color="text.secondary" noWrap>{company.name}</Typography>
          <CloseButton onClick={() => setYearsOpen(false)} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Its books and entries are deleted for good. You will be asked for your password.
          </Typography>
          <Box sx={tray}>{yearsOf(company).map((year) => <DeleteYearRow key={year.id} year={year} />)}</Box>
        </DialogContent>
      </Dialog>

      <Dialog open={carryOpen} onClose={() => setCarryOpen(false)} fullWidth>
        <DialogTitle>
          Start {nextName}
          <CloseButton disabled={carrying} onClick={() => setCarryOpen(false)} />
        </DialogTitle>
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
    </Block>
  );
}
