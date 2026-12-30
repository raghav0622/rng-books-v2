"use client";

import { Skeleton } from "@mui/material";
import { Box, Stack } from "@/components/ui";
import { pageRoom, room } from "@/core/layout/constants";
import { readStatementsLook } from "@/core/report/statementsLook";
import { tokens } from "@/core/theme/tokens";

const bone = { bgcolor: tokens.softOver, transform: "none" } as const;

/** Lines of a list: a square, two lines of words, an amount. */
function ListSkeleton({ rows }: { rows: number }) {
  return (
    <Box aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <Stack key={index} direction="row" spacing={1.25} alignItems="center" sx={{ position: "relative", minHeight: 52, px: 0.5, "& + &::before": { content: '""', position: "absolute", top: 0, left: 50, right: 0, height: "1px", bgcolor: tokens.line } }}>
          <Skeleton variant="rounded" width={38} height={38} sx={{ ...bone, borderRadius: "12px", flexShrink: 0 }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton width={`${30 + ((index * 17) % 30)}%`} height={14} sx={bone} />
            <Skeleton width={`${22 + ((index * 13) % 20)}%`} height={10} sx={{ ...bone, mt: 0.75 }} />
          </Box>
          <Skeleton width={74} height={14} sx={bone} />
        </Stack>
      ))}
    </Box>
  );
}

/**
 * Blocks with cards in them, as statements and books are shown: as many as the
 * window has room for. The same as in app/bootFrame.ts, where the movement is from.
 */
export function BlocksSkeleton() {
  return (
    <Box aria-hidden sx={{ columnWidth: { xs: "max(144px, 24vw)", md: "230px" }, columnGap: "6px", maxHeight: "calc(100dvh - 112px)", overflow: "hidden", animation: "b-wait 1.6s ease-in-out .4s infinite", "& > *": { breakInside: "avoid", mb: "6px" } }}>
      {Array.from({ length: 56 }).map((_, index) => (
        <Box key={index} sx={{ p: "10px 6px 6px", borderRadius: "16px", bgcolor: tokens.soft }}>
          <Box sx={{ height: 14, ml: "5px", mb: "9px", borderRadius: "6px", bgcolor: tokens.softOver }} style={{ width: `${42 + ((index * 17) % 30)}%` }} />
          <Box sx={{ display: "grid", gap: "3px" }}>
            {Array.from({ length: 1 + ((index * 5) % 3) }).map((_, row) => (
              <Box key={row} sx={{ height: 40, borderRadius: "11px", bgcolor: "#fff" }} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** Lists of lines in one outline, as statements are shown in the report. */
function TableSkeleton() {
  return (
    <Box aria-hidden sx={{ columnWidth: { xs: "max(144px, 24vw)", md: "230px" }, columnGap: 0, columnRule: `1px solid ${tokens.lineStrong}`, maxHeight: "calc(100dvh - 112px)", overflow: "hidden", border: `1px solid ${tokens.lineStrong}`, borderRadius: "11px", animation: "b-wait 1.6s ease-in-out .4s infinite" }}>
      {Array.from({ length: 168 }).map((_, index) => (
        <Box key={index} sx={{ height: 30, breakInside: "avoid", borderBottom: `1px solid ${tokens.line}`, bgcolor: index % 7 && index % 7 !== 4 ? undefined : tokens.soft }} />
      ))}
    </Box>
  );
}

const Tools = () => <Skeleton variant="rounded" height={40} sx={{ ...bone, bgcolor: tokens.soft, borderRadius: "12px", width: { xs: "100%", sm: 340 }, mb: { xs: 0.75, md: 1 } }} />;

/** The shape of the page at an address, while it is on its way. */
export const SkeletonFor = ({ path }: { path: string }) =>
  /\/(account|ledger)\/[^/]+$/.test(path) ? <BookSkeleton /> : <PageSkeleton table={/^\/company\/[^/]+\/?$/.test(path) && readStatementsLook() === "table"} />;

/** Any other page: a box to filter with, and under it blocks, or the lines of the Statements. */
function PageSkeleton({ table }: { table: boolean }) {
  return (
    <Box sx={pageRoom}>
      <Tools />
      {table ? <TableSkeleton /> : <BlocksSkeleton />}
    </Box>
  );
}

/** The page of one book: its balance and its months on a ground of their own, its entries on white. */
export function BookSkeleton() {
  return (
    <Box sx={{ bgcolor: tokens.soft }}>
      <Box sx={{ ...room, pt: 0.5, pb: { xs: 1, md: 1.5 }, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 35fr) minmax(0, 65fr)" }, columnGap: 3.5, rowGap: 1.25, alignItems: "center" }}>
        <Box sx={{ px: 0.5 }}>
          <Skeleton variant="rounded" width={190} sx={{ ...bone, height: { xs: 34, lg: 42 }, borderRadius: "10px" }} />
          <Stack direction="row" spacing={3} sx={{ mt: 1.25 }}>
            {[88, 74, 82].map((width) => (
              <Skeleton key={width} width={width} height={30} variant="rounded" sx={{ ...bone, borderRadius: "8px" }} />
            ))}
          </Stack>
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px" }}>
          {[1, 2, 3, 4].map((quarter) => (
            <Skeleton key={quarter} variant="rounded" sx={{ ...bone, height: { xs: 99, md: 150 }, bgcolor: "rgba(255,255,255,.75)", borderRadius: "13px" }} />
          ))}
        </Box>
      </Box>
      <Box sx={{ minHeight: "60vh", borderRadius: "22px 22px 0 0", bgcolor: "background.paper" }}>
        <Box sx={{ ...room, pt: 1 }}>
          <Tools />
          <ListSkeleton rows={10} />
        </Box>
      </Box>
    </Box>
  );
}
