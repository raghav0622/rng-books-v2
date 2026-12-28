"use client";

import { InstallBar } from "@/core/layout/InstallApp";
import { useRouter } from "@/core/navigation/useRouter";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { EmptyState, PageHeader } from "@/components";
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
import Link from "@/core/navigation/Link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import { Alert, Box, Button, ButtonBase, Container, Stack, Typography } from "@mui/material";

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
  const asked = useSearchParams()?.get("do");
  const askedYear = asked ? yearToOpen(compaines, readLastYear(), asked !== "entries") : undefined;
  const placeIn = (yearId: string) => `/company/${yearId}` + (asked === "entries" ? "/transactions" : `?do=${asked}`);
  const askedPlace = askedYear && placeIn(askedYear);
  useEffect(() => {
    if (askedPlace) router.replace(askedPlace);
  }, [askedPlace, router]);
  const choices = asked && !askedYear ? compaines.flatMap((company) => yearsOf(company).filter((year) => !year.locked).map((year) => ({ company, year }))) : [];
  const hasKeyboard = useHasKeyboard();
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
          <ShortcutButton
            title="New company"
            onClick={openCreateCompanyModal}
            shortcut={"shift + n"}
            variant="outlined"
            size="small"
            startIcon={<AddBusinessOutlinedIcon />}
            aria-label="New company"
            sx={{
              height: 36,
              minWidth: 36,
              flexShrink: 0,
              whiteSpace: "nowrap",
              px: { xs: 0, sm: 2 },
              "& .MuiButton-startIcon": { mx: { xs: 0, sm: undefined }, ml: { sm: -0.5 }, mr: { sm: 1 } },
            }}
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
          subtitle={`${compaines.length} ${compaines.length === 1 ? "company" : "companies"} · ${yearCount} financial years. Pick a year to open its books.`}
          actions={<RestoreButton />}
        />
        <AutoBackupRunner companies={compaines} />
        {choices.length ? (
          <Alert severity="info" icon={false} sx={{ mb: 1.25 }}>
            <Typography sx={{ mb: 1, fontWeight: 700 }}>
              {asked === "shared" ? "Which books is the shared file for?" : "Which books do you want to open?"}
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {choices.map(({ company, year }) => (
                <Button key={year.id} component={Link} href={placeIn(year.id)} variant="outlined" sx={{ minHeight: 40, bgcolor: "#fff" }}>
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
              <Stack direction="row" alignItems="center" sx={{ mb: 1.25, borderRadius: 3, bgcolor: "#52525B", color: "#fff", overflow: "hidden" }}>
                <ButtonBase
                  component={Link}
                  href={"/company/" + lastOpen.year.id}
                  sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 1, px: { xs: 1.5, sm: 2 }, py: 1.25, textAlign: "left", "&:hover": { bgcolor: "#3F3F46" }, "&.Mui-focusVisible": { outlineOffset: -4, outlineColor: "#fff" } }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, opacity: 0.8 }}>Continue · FY {lastOpen.year.name}</Typography>
                    <Typography noWrap sx={{ fontWeight: 800, fontSize: 16 }}>{lastOpen.company.name}</Typography>
                  </Box>
                  <ArrowForward sx={{ fontSize: 20, opacity: 0.8 }} />
                </ButtonBase>
                {lastOpen.year.locked ? null : (
                  <Button
                    component={Link}
                    href={`/company/${lastOpen.year.id}?do=entry`}
                    startIcon={<Add />}
                    sx={{ height: 40, mx: 1.25, px: 1.75, flexShrink: 0, whiteSpace: "nowrap", bgcolor: "#fff", color: "#27272A", "&:hover": { bgcolor: "#EDEDEF" }, "& .MuiButton-startIcon": { mr: 0.5 } }}
                  >
                    New entry
                  </Button>
                )}
              </Stack>
            ) : null}
            <Box sx={{ border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper", overflow: "hidden" }}>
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
