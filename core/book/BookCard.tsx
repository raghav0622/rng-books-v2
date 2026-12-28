"use client";

import { Box, ButtonBase } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { useRouter } from "../navigation/useRouter";
import { ChipText, chip, chipWords } from "../group/Block";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";
import { type BookKind, drCr } from "../utils/drcr";
import { BookQuickMenu } from "./BookQuickMenu";

/** Width of the ⋮ at the end of a book, on phones. */
export const DOTS = 30;
/** On phones the ⋮ is always there; elsewhere it shows when the card is pointed at, and until then takes no room. */
const more = {
  "& .MuiIconButton-root": { width: { xs: DOTS, md: 26 }, height: { xs: "100%", md: 26 }, p: 0, borderRadius: "9px", "& svg": { fontSize: { xs: 19, md: 18 } } },
  alignSelf: "stretch",
  flexShrink: 0,
  position: { md: "absolute" },
  top: 4,
  right: 4,
  borderRadius: "9px",
  bgcolor: { md: "#fff" },
  opacity: { md: 0 },
  "*:hover > &, *:focus-within > &": { opacity: 1 },
} as const;

/** A book in the block of its group: pressed it shows its last entries, with Shift it opens, and ⋮ has all else. */
export function BookCard({ kind, id, name, balance, note, title }: { kind: BookKind; id: string; name: string; balance: number; note?: string; title?: string }) {
  const fy = useFYWatch();
  const router = useRouter();
  const openPreview = useStatementPreview();
  const href = `/company/${fy.id}/${kind}/${id}`;
  return (
    <Box data-book={id} sx={{ ...chip, position: "relative", display: "flex", p: 0 }}>
      <ButtonBase
        component={Link}
        href={href}
        title={title}
        onClick={(event: React.MouseEvent) => {
          // Ctrl / ⌘ + click: new tab. Shift + click: open the book. Click: preview.
          if (event.ctrlKey || event.metaKey || !openPreview) return;
          event.preventDefault();
          if (event.shiftKey) router.push(href);
          else openPreview({ type: "book", id, recordType: kind === "account" ? "account-book" : "ledger-book" });
        }}
        sx={{ ...chipWords, flex: 1, minWidth: 0, p: { xs: "4px 0 4px 8px", md: chip.p.md }, borderRadius: "inherit", color: "inherit", textDecoration: "none", textAlign: "left" }}
      >
        <ChipText name={name} value={balance} dc={balance ? drCr(balance, kind) : undefined} note={note} />
      </ButtonBase>
      <Box sx={more}><BookQuickMenu kind={kind} id={id} /></Box>
    </Box>
  );
}
