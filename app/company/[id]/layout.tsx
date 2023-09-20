"use client";

import {
  ShortcutButton,
  ShortcutIconButton,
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
import { Save } from "@mui/icons-material";
import { Button, Chip, Typography } from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect } from "react";

const Sync = () => {
  const { synced } = useSyncStateAPI();
  const sync = useSyncAPI();

  return synced ? null : (
    <>
      <ShortcutIconButton
        color="inherit"
        title="Sync Data"
        shortcut="shift+s"
        onClick={async () => await sync()}
      >
        <Save />
      </ShortcutIconButton>
    </>
  );
};

export const SecondaryToolbar = () => {
  const fy = useFYWatch();
  const { getAtom } = useCompanyStateAPI();
  const company = getAtom(fy.companyId);
  const { open: openCreateAccount, content: contentCreateAccount } =
    useCreateAccountModal();
  const { open: openCreateLegder, content: contentCreateLedger } =
    useCreateLedgerModal();
  const { open: openCreateGroup, content: contentCreateGroup } =
    useCreateGroupModal();

  // const [instance, updateInstance] = usePDF({
  //   document: <BalanceSheetPDFReport fy={fy} />,
  // });

  return (
    <>
      {contentCreateGroup}
      {contentCreateLedger}
      {contentCreateAccount}
      <Typography variant="h6" fontWeight={700} color="black">
        {company?.name}
      </Typography>
      <Chip label={fy?.name} color="primary" size="small" />

      <ShortcutLinkButton href={"/company/" + fy?.id} shortcut="shift+1">
        Dashboard
      </ShortcutLinkButton>
      <Button component={Link} href={"/company/" + fy.id + "/accounts"}>
        Accounts
      </Button>

      <Button component={Link} href={"/company/" + fy.id + "/ledgers"}>
        Ledgers
      </Button>

      {/* {!!instance.blob ? (
        <ShortcutIconButton
          size="small"
          title="Download Statement"
          color="primary"
          shortcut={"SHIFT+P"}
          onClick={() => {
            FileSaver.saveAs(
              //@ts-expect-error
              instance.blob,
              fy.company.name + "-statement"
            );
          }}
        >
          <Download fontSize="inherit" />
        </ShortcutIconButton>
      ) : null} */}
      <div style={{ flexGrow: 1 }} />
      <ShortcutButton
        title="Create Account"
        shortcut="Shift + A"
        onClick={openCreateAccount}
      >
        Add Account
      </ShortcutButton>
      <ShortcutButton
        title="Create Ledger"
        shortcut="Shift + L"
        onClick={openCreateLegder}
      >
        Add Ledger
      </ShortcutButton>
      <ShortcutButton
        title="Create Group of Ledger"
        shortcut="Shift + G"
        onClick={openCreateGroup}
      >
        Add Group
      </ShortcutButton>
    </>
  );
};

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];

  const { render, populate, dePopulate } = usePopulateAndDepopulateState(id);

  const fy = useFYWatch();

  useEffect(() => {
    (async function () {
      await populate();
    })();
    return () => {
      dePopulate();
    };
  }, []);

  if (!render) {
    return null;
  }

  return (
    <DashboardLayout
      primaryToolbar={
        <>
          <Sync />
          <ShortcutLinkButton color="inherit" href={"/"} shortcut={"ctrl+q"}>
            Exit Company
          </ShortcutLinkButton>
        </>
      }
      secondaryToolbar={<SecondaryToolbar />}
    >
      {children}
    </DashboardLayout>
  );
}
