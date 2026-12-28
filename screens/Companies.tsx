"use client";

import { InstallBar } from "@/core/layout/InstallApp";
import { useRouter } from "@/core/navigation/useRouter";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { EmptyState, PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { ShortcutButton } from "@/components/ShortcutButton";
import {
  CompanyBlock,
  DashboardLayout,
  useCompanyList,
  useCreateCompanyModal,
  useCurrentUserStrict,
} from "@/core";
import { Add, MenuBookRounded } from "@mui/icons-material";
import { AutoBackupRunner, RestoreButton } from "@/core/backup/BackupUI";
import { SearchItem, SearchPalette } from "@/core/search/SearchPalette";
import { readLastYear, yearToOpen, yearsOf } from "@/core/company/lastYear";
import { evenLines } from "@/core/company/evenLines";
import { useRoom } from "@/core/group/Wall";
import { pageRoom } from "@/core/layout/constants";
import { barButton } from "@/core/theme/theme";
import Link from "@/core/navigation/Link";
import { useAsked } from "@/core/navigation/address";
import { useCallback, useEffect, useState } from "react";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import { Alert, Button } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";

/** A company needs this much, in px, for its name beside its buttons. */
const NARROWEST = 340;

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
  const { ref, width } = useRoom();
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
      <Box sx={pageRoom}>
        <PageHeader
          title="Your companies"
          subtitle={`${greeting()}${user.name ? ", " + user.name.split(" ")[0] : ""}. ${compaines.length} ${compaines.length === 1 ? "company" : "companies"}, ${yearCount} financial ${yearCount === 1 ? "year" : "years"}`}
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
            <Box ref={ref} sx={{ display: "grid", gap: "8px" }}>
              {lastOpen ? <CompanyBlock company={lastOpen.company} last={lastOpen.year} /> : null}
              {evenLines(compaines.filter((company) => company !== lastOpen?.company), Math.floor((width + 8) / (NARROWEST + 8))).map((line) => (
                <Box key={line[0].id} sx={{ display: "flex", gap: "8px", "& > *": { flex: "1 1 0", minWidth: 0 } }}>
                  {line.map((company) => (
                    <CompanyBlock company={company} key={company.id} />
                  ))}
                </Box>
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
        {/* On wide screens it is in the top bar, beside "New company". */}
        {phone ? (
          <Box sx={{ mt: 1.25, textAlign: "center" }}>
            <RestoreButton />
          </Box>
        ) : null}
      </Box>
    </DashboardLayout>
  );
}
