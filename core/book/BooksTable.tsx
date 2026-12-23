"use client";

import { fireDateString } from "@/schema-utils";
import { ChevronRight, ExpandMore, VisibilityOutlined } from "@mui/icons-material";
import {
  Box,
  Button,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Group } from "../group/_schema";
import { ListFilter } from "../keyboard/ListFilter";
import { useRouter } from "../navigation/useRouter";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";
import { drCr, money } from "../utils/drcr";
import { BookQuickMenu } from "./BookQuickMenu";
import { BookInfo, BooksSort, BooksSortKey, booksTableRows } from "./bookTableRows";

const LABELS: Record<BooksSortKey, string> = {
  name: "Name",
  entries: "Entries",
  last: "Last entry",
  balance: "Balance",
};

/** Accounts or Ledgers as one dense table: groups (with totals) and their books. */
export function BooksTable({ kind, roots }: { kind: "account" | "ledger"; roots: Group[] }) {
  const fy = useFYWatch();
  const router = useRouter();
  const openPreview = useStatementPreview();
  const storeKey = `rng-books:closed-${kind}-groups`;
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<BooksSort>({ key: "name", dir: "asc" });
  const [closed, setClosed] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storeKey);
      if (saved) setClosed(new Set(JSON.parse(saved) as string[]));
    } catch {}
  }, [storeKey]);
  const saveClosed = (next: Set<string>) => {
    setClosed(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(Array.from(next)));
    } catch {}
  };

  const list = kind === "account" ? fy.accounts : fy.ledgers;
  const books = useMemo(() => new Map<string, BookInfo>(list.map((b) => [b.id, b])), [list]);
  const rows = useMemo(
    () => booksTableRows(roots, books, { sort, filter, closed }),
    [roots, books, sort, filter, closed]
  );
  const groupIds = useMemo(
    () => booksTableRows(roots, books, { sort, filter: "", closed: new Set() }).filter((r) => r.type === "group").map((r) => r.id),
    [roots, books, sort]
  );
  const totals = useMemo(() => {
    let dr = 0;
    let cr = 0;
    list.forEach((b) => {
      if (drCr(b.balance || 0, kind) === "Dr") dr += Math.abs(b.balance || 0);
      else cr += Math.abs(b.balance || 0);
    });
    return { dr, cr };
  }, [list, kind]);

  const toggle = (id: string) => {
    const next = new Set(closed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    saveClosed(next);
  };
  const sortBy = (key: BooksSortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" ? "asc" : "desc" }
    );
  const head = (key: BooksSortKey, sx?: object, align?: "right") => (
    <TableCell align={align} sx={sx} sortDirection={sort.key === key ? sort.dir : false}>
      <TableSortLabel active={sort.key === key} direction={sort.key === key ? sort.dir : "asc"} onClick={() => sortBy(key)}>
        {LABELS[key]}
      </TableSortLabel>
    </TableCell>
  );
  const recordType = kind === "account" ? "account-book" : "ledger-book";
  const hrefOf = (id: string) => `/company/${fy.id}/${kind}/${id}`;
  const openBook = (event: React.MouseEvent, id: string) => {
    // Ctrl / ⌘ + click: new tab. Shift + click: open the book. Click: preview.
    if (event.ctrlKey || event.metaKey) {
      window.open(hrefOf(id), "_blank", "noopener");
      return;
    }
    if (event.shiftKey || !openPreview) {
      router.push(hrefOf(id));
      return;
    }
    openPreview({ type: "book", id, recordType });
  };
  const wide = { display: { xs: "none", md: "table-cell" } };

  return (
    <Stack gap={1.25}>
      <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
        <ListFilter value={filter} onChange={setFilter} placeholder="Filter: book or group name" count={rows.filter((r) => r.type === "book").length} />
        <Box sx={{ flex: 1 }} />
        <Button size="small" color="inherit" onClick={() => saveClosed(new Set())} disabled={!closed.size || !!filter}>
          Open all
        </Button>
        <Button size="small" color="inherit" onClick={() => saveClosed(new Set(groupIds))} disabled={!!filter || closed.size >= groupIds.length}>
          Close all
        </Button>
      </Stack>

      <TableContainer
        sx={{
          border: 1,
          borderColor: "divider",
          borderRadius: 3,
          bgcolor: "background.paper",
          "& .MuiTableCell-root": { py: 0.5, fontSize: 13.25, borderColor: "#F0F0F2", px: { xs: 0.75, sm: 1.5 } },
          "& .MuiTableCell-head": { py: 0.75, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase", color: "text.secondary", bgcolor: "#FAFAFA" },
        }}
      >
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {head("name")}
              {head("entries", { ...wide, width: 90 }, "right")}
              {head("last", { ...wide, width: 110 })}
              {head("balance", { width: { xs: 118, sm: 170 } }, "right")}
              <TableCell sx={{ width: { xs: 34, sm: 44 }, px: { xs: "2px !important", sm: 1 } }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} sx={{ color: "text.secondary", py: 2 }}>
                  {filter ? `No book or group matches “${filter}”.` : "No books yet."}
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((row) =>
              row.type === "group" ? (
                <TableRow
                  key={"g-" + row.id}
                  hover
                  onClick={() => (filter ? undefined : toggle(row.id))}
                  sx={{ cursor: filter ? "default" : "pointer", bgcolor: row.depth === 0 ? "#F7F7F8" : "transparent" }}
                >
                  <TableCell sx={{ pl: `${10 + row.depth * 18}px !important` }}>
                    <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
                      {row.open ? <ExpandMore sx={{ fontSize: 18, color: "text.secondary" }} /> : <ChevronRight sx={{ fontSize: 18, color: "text.secondary" }} />}
                      <Typography noWrap sx={{ fontWeight: 750, fontSize: 13.25 }}>
                        {row.name}
                      </Typography>
                      <Typography sx={{ fontSize: 11.5, color: "text.disabled", fontWeight: 600, flexShrink: 0 }}>
                        {row.books}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell sx={wide} />
                  <TableCell sx={wide} />
                  <TableCell align="right" sx={{ fontWeight: 750, color: "text.secondary", whiteSpace: "nowrap", fontSize: { xs: "12px !important", sm: "13.25px !important" } }}>
                    {money(row.balance, kind)}
                  </TableCell>
                  <TableCell align="right" sx={{ px: { xs: "2px !important", sm: 1 } }} onClick={(event) => event.stopPropagation()}>
                    {openPreview ? (
                      <Tooltip title="Preview group">
                        <IconButton size="small" onClick={() => openPreview({ type: "group", id: row.id })}>
                          <VisibilityOutlined sx={{ fontSize: 17 }} />
                        </IconButton>
                      </Tooltip>
                    ) : null}
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow key={"b-" + row.id} hover onClick={(event) => openBook(event, row.id)} sx={{ cursor: "pointer" }}>
                  <TableCell sx={{ pl: `${10 + row.depth * 18 + (row.depth ? 22 : 4)}px !important` }}>
                    <Typography
                      component={Link}
                      href={hrefOf(row.id)}
                      onClick={(event: React.MouseEvent) => event.preventDefault()}
                      noWrap
                      sx={{ display: "block", fontWeight: 600, fontSize: 13.25, color: "text.primary", textDecoration: "none" }}
                    >
                      {row.name}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ ...wide, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
                    {row.entries || "—"}
                  </TableCell>
                  <TableCell sx={{ ...wide, color: "text.secondary", whiteSpace: "nowrap" }}>
                    {row.last ? fireDateString(row.last) : "—"}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 700, whiteSpace: "nowrap", fontSize: { xs: "12px !important", sm: "13.25px !important" }, color: row.balance === 0 ? "text.disabled" : row.balance > 0 ? "success.main" : "error.main" }}
                  >
                    {money(row.balance, kind)}
                  </TableCell>
                  <TableCell align="right" sx={{ px: { xs: "2px !important", sm: 1 } }} onClick={(event) => event.stopPropagation()}>
                    <BookQuickMenu kind={kind} id={row.id} />
                  </TableCell>
                </TableRow>
              )
            )}
          </TableBody>
        </Table>
        <Stack
          direction="row"
          gap={2}
          justifyContent="flex-end"
          flexWrap="wrap"
          sx={{ px: 1.5, py: 0.9, borderTop: "1px solid #E4E4E7", fontSize: 12.5 }}
        >
          <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
            {list.length} books
          </Typography>
          <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
            Dr total <Box component="span" sx={{ color: kind === "account" ? "success.main" : "error.main" }}>{money(kind === "account" ? totals.dr : -totals.dr, kind)}</Box>
          </Typography>
          <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
            Cr total <Box component="span" sx={{ color: kind === "account" ? "error.main" : "success.main" }}>{money(kind === "account" ? -totals.cr : totals.cr, kind)}</Box>
          </Typography>
        </Stack>
      </TableContainer>
      <Typography variant="caption" color="text.secondary" sx={{ px: 0.5 }}>
        Click a book to preview it · Shift + click opens it · Ctrl + click opens it in a new tab · Click a group to open or close it.
      </Typography>
    </Stack>
  );
}
