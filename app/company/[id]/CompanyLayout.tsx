"use client";

import {
  DownloadReport,
  ShortcutButton,
  ShortcutLinkButton,
} from "@/components/";
import {
  DashboardLayout,
  useCompanyStateAPI,
  useCreateAccountModal,
  useCreateGroupModal,
  useCreateLedgerModal,
  useFYWatch,
  usePopulateAndDepopulateState,
  useSyncAPI,
  useSyncStateAPI,
} from "@/core";
import { Add, Save } from "@mui/icons-material";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Button, Chip, Divider, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

const Sync = () => {
  const fy = useFYWatch();
  const { synced } = useSyncStateAPI();
  const sync = useSyncAPI();

  return synced || fy.locked ? null : (
    <ShortcutButton
      title="Save changes"
      shortcut="shift+s"
      onClick={async () => await sync()}
      variant="contained"
      color="warning"
      size="small"
      startIcon={<Save />}
    >
      Save
    </ShortcutButton>
  );
};

function SectionLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      component={Link}
      href={href}
      prefetch
      size="small"
      variant={active ? "contained" : "text"}
      color={active ? "primary" : "inherit"}
      sx={{
        px: 1.25,
        minWidth: 0,
        flexShrink: 0,
        color: active ? "primary.contrastText" : "text.secondary",
      }}
    >
      {children}
    </Button>
  );
}

export const CompanyToolbar: React.FC = () => {
  const fy = useFYWatch();
  const pathname = usePathname();
  const router = useRouter();
  const { getAtom } = useCompanyStateAPI();
  const company = getAtom(fy.companyId);
  const { open: openCreateAccount, content: contentCreateAccount } =
    useCreateAccountModal();
  const { open: openCreateLegder, content: contentCreateLedger } =
    useCreateLedgerModal();
  const { open: openCreateGroup, content: contentCreateGroup } =
    useCreateGroupModal();
  const base = "/company/" + fy.id;
  const section = pathname.startsWith(base + "/account")
    ? "accounts"
    : pathname.startsWith(base + "/ledger")
    ? "ledgers"
    : pathname.startsWith(base + "/groups")
    ? "groups"
    : pathname.startsWith(base + "/transactions")
    ? "transactions"
    : "statements";

  useEffect(() => {
    [
      base,
      base + "/accounts",
      base + "/ledgers",
      base + "/groups",
      base + "/transactions",
    ].forEach((href) => router.prefetch(href));
  }, [base, router]);

  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1}
      sx={{ width: "100%", minWidth: 0 }}
    >
      {contentCreateGroup}
      {contentCreateLedger}
      {contentCreateAccount}

      <ShortcutLinkButton href={"/"} shortcut={"ctrl+q"} size="small">
        Companies
      </ShortcutLinkButton>

      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        sx={{ minWidth: 0, flexShrink: 1, display: { xs: "none", sm: "flex" } }}
      >
        <Typography fontWeight={700} noWrap sx={{ maxWidth: 160 }}>
          {company?.name}
        </Typography>
        <Chip label={fy?.name} color="primary" size="small" variant="outlined" />
        {fy.locked ? <Chip label="Locked" size="small" color="warning" /> : null}
      </Stack>

      <Stack
        direction="row"
        spacing={0.25}
        alignItems="center"
        sx={{
          minWidth: 0,
          overflowX: "auto",
          flexShrink: 1,
          p: 0.35,
          borderRadius: 2,
          bgcolor: "action.hover",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        <ShortcutLinkButton
          href={base}
          shortcut="shift+1"
          size="small"
          variant={section === "statements" ? "contained" : "text"}
          color={section === "statements" ? "primary" : "inherit"}
          sx={{
            px: 1.25,
            minWidth: 0,
            flexShrink: 0,
            color:
              section === "statements"
                ? "primary.contrastText"
                : "text.secondary",
          }}
        >
          Statements
        </ShortcutLinkButton>
        <SectionLink href={base + "/accounts"} active={section === "accounts"}>
          Accounts
        </SectionLink>
        <SectionLink href={base + "/ledgers"} active={section === "ledgers"}>
          Ledgers
        </SectionLink>
        <SectionLink href={base + "/groups"} active={section === "groups"}>
          Groups
        </SectionLink>
        <SectionLink
          href={base + "/transactions"}
          active={section === "transactions"}
        >
          Transactions
        </SectionLink>
      </Stack>

      <Stack
        direction="row"
        spacing={0.75}
        alignItems="center"
        sx={{
          ml: "auto",
          flexShrink: 0,
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          "& > *": { flexShrink: 0 },
        }}
      >
        <Sync />
        {fy.locked ? null : (
          <>
            <Divider
              orientation="vertical"
              flexItem
              sx={{ mx: 0.25, display: { xs: "none", md: "block" } }}
            />
            <ShortcutButton
              title="New account"
              shortcut="Shift + A"
              onClick={openCreateAccount}
              variant="contained"
              size="small"
              startIcon={<Add />}
            >
              New account
            </ShortcutButton>
            <ShortcutButton
              title="New ledger"
              shortcut="Shift + L"
              onClick={openCreateLegder}
              variant="outlined"
              size="small"
              startIcon={<Add />}
            >
              New ledger
            </ShortcutButton>
            <ShortcutButton
              title="New group"
              shortcut="Shift + G"
              onClick={openCreateGroup}
              variant="outlined"
              size="small"
              startIcon={<Add />}
            >
              New group
            </ShortcutButton>
          </>
        )}
        <DownloadReport />
      </Stack>
    </Stack>
  );
};

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];
  const [status, setStatus] = useState<"loading" | "ready" | "missing">(
    "loading"
  );

  const { populate, dePopulate } = usePopulateAndDepopulateState(id);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    populate(() => !cancelled)
      .then((loaded) => {
        if (!cancelled) {
          setStatus(loaded ? "ready" : "missing");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("missing");
        }
      });

    return () => {
      cancelled = true;
      dePopulate();
    };
  }, [id]);

  return (
    <DashboardLayout
      primaryToolbar={
        status === "ready" ? (
          <CompanyToolbar />
        ) : (
          <ShortcutLinkButton href={"/"} shortcut={"ctrl+q"} size="small">
            Companies
          </ShortcutLinkButton>
        )
      }
    >
      {status === "ready" ? (
        <>{children}</>
      ) : status === "loading" ? (
        <LoadingScreen label="Opening the books..." />
      ) : (
        <Stack
          alignItems="center"
          justifyContent="center"
          spacing={1.5}
          sx={{ minHeight: "60vh", px: 3, textAlign: "center" }}
        >
          <Typography variant="h5">These books are not available</Typography>
          <Typography color="text.secondary">
            This financial year is missing, or it belongs to another account.
          </Typography>
          <Button component={Link} href="/" variant="contained">
            Back to companies
          </Button>
        </Stack>
      )}
    </DashboardLayout>
  );
}
