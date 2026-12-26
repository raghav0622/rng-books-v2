"use client";

import { Box, Skeleton, Stack } from "@mui/material";

const bone = { bgcolor: "#EBEBED", transform: "none" } as const;

/** Placeholder rows shaped like a list card. */
export function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, overflow: "hidden" }}>
      {Array.from({ length: rows }).map((_, index) => (
        <Stack
          key={index}
          direction="row"
          spacing={1.25}
          alignItems="center"
          sx={{ px: 1.5, py: 1.1, "& + &": { borderTop: "1px solid #F0F0F2" } }}
        >
          <Skeleton variant="rounded" width={30} height={30} sx={{ ...bone, borderRadius: 2 }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton width={`${45 + ((index * 17) % 35)}%`} height={14} sx={bone} />
            <Skeleton width="25%" height={10} sx={{ ...bone, mt: 0.75 }} />
          </Box>
          <Skeleton width={84} height={14} sx={bone} />
        </Stack>
      ))}
    </Box>
  );
}

/** Page-shaped placeholder: title and "New entry" (wide screens have them in the top bar), a filter, a list. */
export function PageSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Box sx={{ maxWidth: 1536, mx: "auto", py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ display: { md: "none" }, mb: 1 }}>
        <Skeleton variant="rounded" width={130} height={24} sx={bone} />
        <Skeleton variant="rounded" width={112} height={40} sx={{ ...bone, borderRadius: 2.5 }} />
      </Stack>
      <Skeleton variant="rounded" height={40} sx={{ ...bone, borderRadius: 3, width: { xs: "100%", sm: 320 }, mb: 1 }} />
      <ListSkeleton rows={rows} />
    </Box>
  );
}

/** Sticky book header + list placeholder for account and ledger pages. */
export function BookSkeleton() {
  return (
    <>
      <Box sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 0.9, md: 1.25 }, borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Stack direction="row" spacing={{ xs: 0.75, md: 1.25 }} alignItems="center" sx={{ maxWidth: 1536, mx: "auto" }}>
          <Skeleton variant="rounded" width={40} height={40} sx={{ ...bone, borderRadius: 2.5, display: { xs: "none", md: "block" } }} />
          <Box sx={{ flex: 1 }}>
            <Skeleton width={130} height={16} sx={bone} />
            <Skeleton width={90} height={14} sx={{ ...bone, mt: 0.75 }} />
          </Box>
          <Skeleton variant="rounded" width={112} height={40} sx={{ ...bone, borderRadius: 2.5 }} />
          <Skeleton variant="rounded" width={40} height={40} sx={{ ...bone, borderRadius: 2.5, display: { md: "none" } }} />
        </Stack>
      </Box>
      <Box sx={{ maxWidth: 1536, mx: "auto", px: { xs: 1, sm: 2, md: 3 }, py: { xs: 1, md: 2 } }}>
        <Stack direction="row" spacing={0.5} sx={{ mb: 1.5, overflow: "hidden" }}>
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} variant="rounded" width={52} sx={{ ...bone, height: { xs: 34, md: 24 }, borderRadius: 3, flexShrink: 0 }} />
          ))}
        </Stack>
        <Skeleton variant="rounded" sx={{ ...bone, height: { xs: 116, md: 58 }, borderRadius: 3, mb: 1.5 }} />
        <ListSkeleton rows={10} />
      </Box>
    </>
  );
}

/**
 * The app's frame drawn instantly while sign-in and data load: sidebar, top bar,
 * page skeleton and (on phones) the bottom bar. No full-screen splash.
 */
export function AppShellSkeleton() {
  const line = "1px solid #E4E4E7";
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "#F6F6F7", display: "flex" }}>
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          gap: 1,
          position: "fixed",
          inset: "0 auto 0 0",
          width: 256,
          bgcolor: "#FAFAFA",
          borderRight: line,
          px: 2,
          py: 2.25,
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2.5 }}>
          <Skeleton variant="rounded" width={34} height={34} sx={{ ...bone, borderRadius: 2.5 }} />
          <Skeleton width={96} height={16} sx={bone} />
        </Stack>
        <Skeleton variant="rounded" height={62} sx={{ ...bone, borderRadius: 3, mb: 2 }} />
        {Array.from({ length: 5 }).map((_, index) => (
          <Stack key={index} direction="row" spacing={1.25} alignItems="center" sx={{ px: 1, py: 0.9 }}>
            <Skeleton variant="rounded" width={20} height={20} sx={{ ...bone, borderRadius: 1.5 }} />
            <Skeleton width={70 + ((index * 23) % 40)} height={13} sx={bone} />
          </Stack>
        ))}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, ml: { md: "256px" } }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ height: 64, px: { xs: 1, md: 3 }, borderBottom: line, bgcolor: "rgba(255,255,255,.8)" }}
        >
          <Skeleton variant="rounded" width={34} height={34} sx={{ ...bone, borderRadius: 2.5, display: { md: "none" } }} />
          <Skeleton width={140} height={18} sx={bone} />
          <Box sx={{ flex: 1 }} />
          <Skeleton variant="rounded" width={220} height={36} sx={{ ...bone, borderRadius: 2.5, display: { xs: "none", sm: "block" } }} />
          <Skeleton variant="rounded" width={84} height={36} sx={{ ...bone, borderRadius: 2.5 }} />
        </Stack>
        <PageSkeleton />
      </Box>
      <Skeleton
        variant="rounded"
        height={60}
        sx={{ ...bone, display: { md: "none" }, position: "fixed", left: 12, right: 12, bottom: 12, borderRadius: 5 }}
      />
    </Box>
  );
}
