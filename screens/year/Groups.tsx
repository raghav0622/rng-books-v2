"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { money } from "@/core/utils/drcr";
import { GroupToolbar, countBooks, isBuiltinGroupId, useFYWatch } from "@/core";
import { currency } from "@/schema-utils";
import { PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { CreateGroupPayload } from "@/core/group/_schema";
import { missingDefaultGroups } from "@/core/group/defaults";
import { useYearContext } from "@/core/year";
import { PlaylistAdd } from "@mui/icons-material";
import {
  Button,
  Snackbar,
  Chip,
  Container,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { Box, Stack, Tip, Typography } from "@/components/ui";
import { useState } from "react";
import { byName } from "@/core/utils/sortOrder";

function AddStandardGroupsButton() {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const missing = missingDefaultGroups(fy.groups);

  if (fy.locked || missing.length === 0) {
    return null;
  }

  return (
    <>
      <Tip title={"Adds " + missing.map((g) => g.name).join(", ")}>
        <span>
          <Button
            variant="outlined"
            size="small"
            startIcon={<PlaylistAdd />}
            disabled={busy}
            sx={{ height: { xs: 38, md: 34 } }}
            onClick={async () => {
              setBusy(true);
              try {
                await mutate((draft) => {
                  missing.forEach((item) =>
                    draft.createGroup({
                      name: item.name,
                      type: item.type,
                      description: item.description,
                      summarize: false,
                      group: "",
                    } as CreateGroupPayload)
                  );
                });
                setMessage(`${missing.length} standard groups added.`);
              } catch {
                setMessage("The standard groups could not be added.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Add standard groups ({missing.length})
          </Button>
        </span>
      </Tip>
      <Snackbar
        open={!!message}
        autoHideDuration={3000}
        onClose={() => setMessage(null)}
        message={message}
      />
    </>
  );
}

export default function GroupsPage() {
  const fy = useFYWatch();
  const groups = [...fy.groups].sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === "Account" ? -1 : 1;
    }
    if (isBuiltinGroupId(left.id) !== isBuiltinGroupId(right.id)) {
      return isBuiltinGroupId(left.id) ? -1 : 1;
    }
    return byName(left, right);
  });

  const parentName = (parentId: string) => {
    const parent = fy.groups.find((group) => group.id === parentId);
    if (parent) {
      return parent.name;
    }
    return parentId ? parentId : "—";
  };

  const hasKeyboard = useHasKeyboard();
  const phone = usePhoneLayout();
  const addStandard = !fy.locked && missingDefaultGroups(fy.groups).length ? <AddStandardGroupsButton /> : undefined;
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Groups"
        subtitle={`Balance Sheet and Capital A/c are built-in.${hasKeyboard ? " Shift + G adds your own." : ""}`}
        actions={phone ? addStandard : undefined}
      />
      {(["Account", "Ledger"] as const).map((type) => {
        const list = groups.filter((group) => group.type === type);
        if (!list.length) return null;
        return (
          <Box key={type} sx={{ mb: { xs: 1.5, md: 2.5 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ minHeight: { md: 32 }, mb: 0.75, px: 0.25 }}>
              <Typography component="h2" sx={{ fontSize: { xs: 14.5, md: 15 }, fontWeight: 700, letterSpacing: "-0.01em" }}>
                {type === "Account" ? "Balance Sheet groups" : "Capital A/c groups"}
                <Box component="span" sx={{ ml: 0.75, fontWeight: 500, color: "text.secondary" }}>{list.length}</Box>
              </Typography>
              {type === "Account" && !phone ? addStandard : null}
            </Stack>
            {phone ? (
              <Box sx={{ border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper", overflow: "hidden" }}>
                {list.map((group) => {
                  const books = countBooks(group);
                  const inside = parentName(group.group);
                  return (
                    <Stack
                      key={group.id}
                      direction="row"
                      alignItems="center"
                      gap={1}
                      sx={{ minHeight: 58, pl: 1.5, pr: 0.5, "& + &": { borderTop: 1, borderColor: "divider" } }}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography noWrap sx={{ fontWeight: 600, fontSize: 14.5 }}>{group.name}</Typography>
                        <Typography noWrap sx={{ fontSize: 12.5, color: "text.secondary" }}>
                          {books} {books === 1 ? "book" : "books"}
                          {inside === "—" ? "" : `, in ${inside}`}
                          {group.summarize ? ", one total line" : ""}
                        </Typography>
                      </Box>
                      <Typography
                        sx={{ fontWeight: 700, fontSize: 14.5, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: books ? (group.balance >= 0 ? "success.main" : "error.main") : "text.disabled" }}
                      >
                        {money(group.balance, group.type === "Account" ? "account" : "ledger")}
                      </Typography>
                      <Box sx={{ width: 38, flexShrink: 0 }}>
                        {group.editable && !fy.locked ? (
                          <ToolbarMenu lazy label={`More for ${group.name}`} sx={{ width: 38, height: 44, border: 0, boxShadow: "none", backgroundColor: "transparent", color: "text.secondary" }}>
                            <GroupToolbar group={group} />
                          </ToolbarMenu>
                        ) : null}
                      </Box>
                    </Stack>
                  );
                })}
              </Box>
            ) : (
            <Box
              sx={{
                display: "grid",
                gap: { xs: 0.75, sm: 1 },
                gridTemplateColumns: {
                  xs: "repeat(2, minmax(0, 1fr))",
                  md: "repeat(3, minmax(0, 1fr))",
                  xl: "repeat(4, minmax(0, 1fr))",
                },
              }}
            >
              {list.map((group) => {
                const books = countBooks(group);
                const inside = parentName(group.group);
                return (
                  <Box
                    key={group.id}
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      minWidth: 0,
                      borderRadius: 2.5,
                      border: 1,
                      borderColor: "divider",
                      bgcolor: "background.paper",
                      px: { xs: 1, sm: 1.25 },
                      pt: { xs: 0.75, sm: 1 },
                      pb: { xs: 0.75, sm: 0.9 },
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography noWrap title={group.description || undefined} sx={{ fontWeight: 700, fontSize: { xs: 12.5, sm: 13.5 } }}>
                        {group.name}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                        {inside === "—" ? "Top level" : "in " + inside}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary" }}>
                        {books} {books === 1 ? "book" : "books"}
                        {group.summarize ? (
                          <Tip title="Statements show this group as one total line, with its own statement below.">
                            <Box component="span" sx={{ fontWeight: 700 }}> · ∑ One total line</Box>
                          </Tip>
                        ) : null}
                      </Typography>
                    </Box>
                    {/* Balance and actions share the footer, so the name keeps the full width. */}
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      gap={0.5}
                      sx={{ mt: 0.75, pt: 0.5, borderTop: "1px dashed #E6E2DA", minHeight: 28 }}
                    >
                      <Typography
                        noWrap
                        sx={{
                          minWidth: 0,
                          fontWeight: 750,
                          fontSize: { xs: 12.5, sm: 13.5 },
                          fontVariantNumeric: "tabular-nums",
                          color: group.balance >= 0 ? "success.main" : "error.main",
                        }}
                      >
                        {money(group.balance, group.type === "Account" ? "account" : "ledger")}
                      </Typography>
                      <Box sx={{ flexShrink: 0, mr: -0.5, display: "flex", "& .MuiIconButton-root": { p: 0.5 }, "& svg": { fontSize: 17 } }}>
                        {fy.locked ? (
                          <Chip size="small" label="Locked" color="warning" sx={{ height: 20, fontSize: 11 }} />
                        ) : group.editable ? (
                          <GroupToolbar group={group} />
                        ) : (
                          <Chip size="small" label="Built-in" variant="outlined" sx={{ height: 20, fontSize: 11, display: { xs: "none", sm: "inline-flex" } }} />
                        )}
                      </Box>
                    </Stack>
                  </Box>
                );
              })}
            </Box>
            )}
          </Box>
        );
      })}
    </Container>
  );
}
