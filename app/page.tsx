"use client";

import { EmptyState, PageHeader } from "@/components";
import { ShortcutButton } from "@/components/ShortcutButton";
import {
  CompanyCard,
  DashboardLayout,
  useCompanyList,
  useCreateCompanyModal,
  useCurrentUserStrict,
} from "@/core";
import { Add, MenuBookRounded } from "@mui/icons-material";
import { AutoBackupRunner, RestoreButton } from "@/core/backup/BackupUI";
import { SearchItem, SearchPalette } from "@/core/search/SearchPalette";
import { useCallback } from "react";
import AddBusinessOutlinedIcon from "@mui/icons-material/AddBusinessOutlined";
import { Box, Container } from "@mui/material";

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
        sublabel: "Shift + N",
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
    [compaines, openCreateCompanyModal]
  );

  return (
    <DashboardLayout
      primaryToolbar={
        <>
          <SearchPalette getItems={getItems} placeholder="Search companies and years…" />
          <ShortcutButton
            title="Create Company"
            onClick={openCreateCompanyModal}
            shortcut={"shift + n"}
            variant="contained"
            size="small"
            startIcon={<Add />}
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
        {compaines.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              gap: 1.25,
              gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
            }}
          >
            {compaines.map((c) => (
              <CompanyCard company={c} key={"company-" + c.id} />
            ))}
          </Box>
        ) : (
          <EmptyState
            icon={<AddBusinessOutlinedIcon />}
            title="No companies yet"
            action={
              <ShortcutButton
                title="Create Company"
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
