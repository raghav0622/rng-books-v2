"use client";

import { InstallBar } from "@/core/layout/InstallApp";
import { useRouter } from "@/core/navigation/useRouter";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { EmptyState, PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { ShortcutButton } from "@/components/ShortcutButton";
import {
  CompanyRow,
  DashboardLayout,
  useCompanyList,
  useCreateCompanyModal,
  useCurrentUserStrict,
} from "@/core";
import { Add, ArrowForward, MenuBookRounded } from "@mui/icons-material";
import { AutoBackupRunner, RestoreButton } from "@/core/backup/BackupUI";
import { SearchItem, SearchPalette } from "@/core/search/SearchPalette";
import { readLastYear, yearToOpen, yearsOf } from "@/core/company/lastYear";
import { barButton, tokens } from "@/core/theme/theme";
import Link from "@/core/navigation/Link";
import { useAsked } from "@/core/navigation/address";
import { useCallback, useEffect, useState } from "react";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import { Alert, Button, Container } from "@mui/material";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default function UserDashboardPage() {
  const { open: openCreateCompanyModal, content: createCompanyModalContent } =
    useCreateCompanyModal();
  const user = useCurrentUserStrict();
  const compaines = useCompanyList();
  const yearCount = compaines.reduce((sum, c) => sum + (c.fy?.length ?? 0), 0);
  // Kept on this device; read after mount so the first paint matches the server's.
  const [lastYear, setLastYear] = useState<string | null>(null);
  useEffect(() => setLastYear(readLastYear()), []);
  const lastOpen = compaines
    .flatMap((company) => (company.fy ?? []).map((year) => ({ company, year })))
    .find(({ year }) => year.id === lastYear);
  // From the installed app's icon menu, a notification or the phone's share list:
  // go on to the year it is for. On a new device that may have to be asked.
  const router = useRouter();
  const asked = useAsked("do");
  const askedYear = asked ? yearToOpen(compaines, readLastYear(), asked !== "entries") : undefined;
  const placeIn = (yearId: string) => `/company/${yearId}` + (asked === "entries" ? "/transactions" : `?do=${asked}`);
  const askedPlace = askedYear && placeIn(askedYear);
  useEffect(() => {
    if (askedPlace) router.replace(askedPlace);
  }, [askedPlace, router]);
  const choices = asked && !askedYear ? compaines.flatMap((company) => yearsOf(company).filter((year) => !year.locked).map((year) => ({ company, year }))) : [];
  const hasKeyboard = useHasKeyboard();
  const phone = usePhoneLayout();
  const getItems = useCallback(
    (): SearchItem[] => [
      ...compaines.flatMap((company) =>
        (company.fy ?? []).map((year) => ({
          id: year.id,
          group: "Companies",
          label: `${company.name} · FY ${year.name}`,
          sublabel: `PAN ${company.panCard}${year.locked ? " · closed year" : ""}`,
          keywords: company.name,
          href: "/company/" + year.id,
        }))
      ),
      {
        id: "new-company",
        group: "Actions",
        label: "New company",
        sublabel: hasKeyboard ? "Shift + N" : undefined,
        onSelect: openCreateCompanyModal,
        icon: <Add />,
      },
      {
        id: "docs",
        group: "Actions",
        label: "Help & docs",
        sublabel: "How the app and Indian accounts work",
        href: "/docs",
        icon: <MenuBookRounded />,
      },
    ],
    [compaines, openCreateCompanyModal, hasKeyboard]
  );

  return (
    <DashboardLayout
      primaryToolbar={
        <>
          <SearchPalette getItems={getItems} placeholder="Search companies and years…" />
          {phone ? null : <RestoreButton sx={barButton} />}
          <ShortcutButton
            title="New company"
            onClick={openCreateCompanyModal}
            shortcut={"shift + n"}
            variant="outlined"
            size="small"
            startIcon={<AddBusinessOutlinedIcon />}
            aria-label="New company"
            sx={barButton}
          >
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              New company
            </Box>
          </ShortcutButton>
          {createCompanyModalContent}
        </>
      }
    >
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3.5 }, px: { xs: 1.5, sm: 2, md: 3 } }}>
        <PageHeader
          eyebrow={greeting() + (user.name ? ", " + user.name.split(" ")[0] : "")}
          title="Your companies"
          subtitle={`${compaines.length} ${compaines.length === 1 ? "company" : "companies"}, ${yearCount} financial ${yearCount === 1 ? "year" : "years"}`}
          // On wide screens it is in the top bar, beside "New company".
          actions={phone ? <RestoreButton /> : undefined}
        />
        <AutoBackupRunner companies={compaines} />
        {choices.length ? (
          <Alert severity="info" icon={false} sx={{ mb: 1.25 }}>
            <Typography sx={{ mb: 1, fontWeight: 600 }}>
              {asked === "shared" ? "Which books is the shared file for?" : "Which books do you want to open?"}
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {choices.map(({ company, year }) => (
                <Button key={year.id} component={Link} href={placeIn(year.id)} variant="outlined">
                  {company.name} · {year.name}
                </Button>
              ))}
            </Stack>
          </Alert>
        ) : null}
        {compaines.length > 0 ? (
          <>
            <InstallBar />
            {lastOpen ? (
              <Stack direction="row" alignItems="center" sx={{ mb: { xs: 1.25, md: 2 }, borderRadius: "12px", background: tokens.umberGradient, color: "#fff", overflow: "hidden", boxShadow: `inset 0 1px 0 rgba(255,255,255,.14), ${tokens.shadowMd}` }}>
                <ButtonBase
                  component={Link}
                  href={"/company/" + lastOpen.year.id}
                  sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 1.25, px: { xs: 1.75, sm: 2.25 }, py: { xs: 1.5, md: 1.75 }, textAlign: "left", "& svg": { transition: "transform .2s" }, "&:hover svg": { transform: "translateX(3px)" }, "&:focus-visible": { outlineOffset: -4, outlineColor: tokens.brassLight } }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 13, lineHeight: 1.35, color: tokens.brassLight }}>Continue with {lastOpen.year.name}</Typography>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: 17, md: 19 }, lineHeight: 1.3, letterSpacing: "-0.015em" }}>{lastOpen.company.name}</Typography>
                  </Box>
                  <ArrowForward sx={{ fontSize: 21, color: tokens.brassLight }} />
                </ButtonBase>
                {lastOpen.year.locked ? null : (
                  <Button
                    component={Link}
                    href={`/company/${lastOpen.year.id}?do=entry`}
                    variant="contained"
                    color="secondary"
                    startIcon={<Add />}
                    sx={{ height: 42, mx: { xs: 1.5, md: 1.75 }, px: 2, flexShrink: 0, whiteSpace: "nowrap" }}
                  >
                    New entry
                  </Button>
                )}
              </Stack>
            ) : null}
            <Box sx={{ border: 1, borderColor: "divider", borderRadius: "12px", bgcolor: "background.paper", overflow: "hidden", boxShadow: tokens.shadowSm }}>
              {compaines.map((c) => (
                <CompanyRow company={c} key={"company-" + c.id} />
              ))}
            </Box>
          </>
        ) : (
          <EmptyState
            icon={<AddBusinessOutlinedIcon />}
            title="No companies yet"
            action={
              <ShortcutButton
                title="New company"
                onClick={openCreateCompanyModal}
                shortcut={"shift + n"}
                variant="contained"
                startIcon={<Add />}
              >
                New company
              </ShortcutButton>
            }
          >
            Create a company, then add its first financial year.
          </EmptyState>
        )}
      </Container>
    </DashboardLayout>
  );
}
