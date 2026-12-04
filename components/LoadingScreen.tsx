"use client";

import { Box, CircularProgress, Stack, Typography } from "@mui/material";

export function LoadingScreen({
  label,
  fullPage = false,
}: {
  label: string;
  fullPage?: boolean;
}) {
  return (
    <Box
      sx={{
        minHeight: fullPage ? "100vh" : "60vh",
        display: "grid",
        placeItems: "center",
        bgcolor: fullPage ? "#f3f0e8" : "transparent",
        px: 3,
      }}
    >
      <Stack alignItems="center" spacing={2}>
        <CircularProgress sx={{ color: "#1f3a5f" }} />
        <Typography sx={{ color: "#5e6872" }}>{label}</Typography>
      </Stack>
    </Box>
  );
}
