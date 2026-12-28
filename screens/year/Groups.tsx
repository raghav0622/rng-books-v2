"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { drCr } from "@/core/utils/drcr";
import { GroupToolbar, countBooks, useFYWatch } from "@/core";
import { PageHeader } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "@/core/group/Block";
import { type CreateGroupPayload, type Group, builtinGroupIdForType } from "@/core/group/_schema";
import { missingDefaultGroups } from "@/core/group/defaults";
import { FIXED_SPACE, type Load, PAD } from "@/core/group/measure";
import { useGroupColours } from "@/core/group/useColours";
import { Wall, useRoom } from "@/core/group/Wall";
import { StatementPreviewProvider, useStatementPreview } from "@/core/report/StatementPreview";
import { heading } from "@/core/theme/theme";
import { useYearContext } from "@/core/year";
import { PlaylistAdd } from "@mui/icons-material";
import { Button, Snackbar } from "@mui/material";
import { pageRoom } from "@/core/layout/constants";
import { Amount, Box, ButtonBase, Stack, Tip, Typography } from "@/components/ui";
import { type ReactNode, useMemo, useState } from "react";
import { alphabetical } from "@/core/utils/sortOrder";

function AddStandardGroupsButton() {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const phone = usePhoneLayout();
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
            sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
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
            {phone ? "Add standard" : "Add standard groups"} ({missing.length})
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

/** A group with what lies in it: groups, and the books of which only the names are said here. */
type Node = { group: Group; books: Group["watch"]; inside: Node[]; load: Load };

const LINE_HEIGHT = 18;

function treeOf(groups: Group[], parent: string, phone: boolean): Node[] {
  return alphabetical(groups.filter((group) => group.group === parent)).map((group) => {
    const inside = treeOf(groups, group.id, phone);
    const books = alphabetical(group.watch.filter((one) => one.recordType !== "group"));
    const cards = books.map(({ name }) => ({ name }));
    return {
      group,
      books,
      inside,
      load: {
        id: group.id,
        name: group.name + FIXED_SPACE + countBooks(group),
        value: group.balance,
        dc: group.balance ? drCr(group.balance, group.type === "Account" ? "account" : "ledger") : undefined,
        headEnd: phone ? 30 : 58,
        between: group.summarize ? LINE_HEIGHT : 0,
        ...(inside.length ? { parts: [...inside.map((one) => one.load), ...(cards.length ? [{ id: "own", cards }] : [])] } : { cards }),
      },
    };
  });
}

/** Balance Sheet or Capital A/c: its groups as they lie in each other. */
function Tree({ type, action }: { type: Group["type"]; action?: ReactNode }) {
  const fy = useFYWatch();
  const phone = usePhoneLayout();
  const colours = useGroupColours();
  const openPreview = useStatementPreview();
  const { ref, width } = useRoom();
  const root = builtinGroupIdForType(type);
  const nodes = useMemo(() => treeOf(fy.groups, root, phone), [fy.groups, root, phone]);
  const loads = useMemo(() => nodes.map((node) => node.load), [nodes]);
  const whole = fy.groups.find((group) => group.id === root);
  const outside = whole?.watch.filter((one) => one.recordType !== "group").length;

  const names = (books: Node["books"]) => (
    <Box sx={chips}>
      {books.map(({ id, name, recordType }) => (
        <ButtonBase key={id} onClick={() => recordType !== "group" && openPreview?.({ type: "book", id, recordType })} sx={{ ...chip, ...chipWords }}>
          <ChipText name={name} />
        </ButtonBase>
      ))}
    </Box>
  );
  const block = ({ group, books, inside, load }: Node, own: number, inner?: boolean): ReactNode => (
    <Block inner={inner} colour={inner ? undefined : colours.get(group.id)} aria-label={group.name}>
      <Box sx={{ position: "relative", pr: `${load.headEnd}px` }}>
        <BlockHead
          inner={inner}
          title={group.description || undefined}
          name={<>{group.name + FIXED_SPACE}<Box component="span" sx={{ fontWeight: 500, opacity: 0.6 }}>{countBooks(group)}</Box></>}
          value={group.balance}
          dc={load.dc}
          onClick={() => openPreview?.({ type: "group", id: group.id })}
        />
        {fy.locked || !group.editable ? null : phone ? (
          <ToolbarMenu lazy label={`More for ${group.name}`} sx={{ position: "absolute", top: -9, right: -5, width: 36, height: 38, minHeight: 0, border: 0, backgroundColor: "transparent", color: "inherit" }}>
            <GroupToolbar group={group} />
          </ToolbarMenu>
        ) : (
          <Box sx={{ position: "absolute", top: -4, right: -1, display: "flex", "& .MuiIconButton-root": { width: 28, height: 28, minWidth: 0, minHeight: 0, p: 0, border: 0, backgroundColor: "transparent" }, "& svg": { fontSize: 17 } }}>
            <GroupToolbar group={group} />
          </Box>
        )}
      </Box>
      {group.summarize ? <Typography title="Statements show this group as one total line, with its own statement below." sx={{ height: LINE_HEIGHT, px: "5px", fontSize: 12.5, lineHeight: 1.1, color: "text.secondary" }}>One total line in statements</Typography> : null}
      {load.parts ? (
        <Wall inner loads={load.parts} width={own - 2 * (inner ? PAD.inner : PAD.block)[1]}>
          {(at, room) => (inside[at] ? block(inside[at], room, true) : names(books))}
        </Wall>
      ) : books.length ? (
        names(books)
      ) : null}
    </Block>
  );

  return (
    <Box component="section">
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ minHeight: { xs: 34, md: 40 }, px: 0.5, pb: 0.5 }}>
        <Typography component="h2" sx={{ ...heading, fontSize: { xs: 20, md: 24 }, whiteSpace: "nowrap" }}>
          {whole?.name}
          {whole?.balance ? <Box component="span" sx={{ ml: 1, fontSize: { xs: 15, md: 17 }, color: "text.secondary" }}><Amount value={whole.balance} dc={drCr(whole.balance, type === "Account" ? "account" : "ledger")} /></Box> : null}
        </Typography>
        {action}
      </Stack>
      <Box ref={ref}>
        <Wall loads={loads} width={width}>{(index, own) => block(nodes[index], own)}</Wall>
      </Box>
      {outside ? <Typography sx={{ px: 0.75, pt: 0.75, fontSize: 13, color: "text.secondary" }}>{outside} {outside === 1 ? "book is" : "books are"} in no group.</Typography> : null}
    </Box>
  );
}

export default function GroupsPage() {
  const hasKeyboard = useHasKeyboard();
  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
        <PageHeader title="Groups" subtitle={`Every book lies in one.${hasKeyboard ? " Shift + G adds your own." : ""}`} />
        <Stack gap={{ xs: 1.25, md: 1.75 }}>
          <Tree type="Account" action={<AddStandardGroupsButton />} />
          <Tree type="Ledger" />
        </Stack>
      </Box>
    </StatementPreviewProvider>
  );
}
