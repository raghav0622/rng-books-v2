"use client";

import { BrandMark } from "@/core/layout/BrandMark";
import { Box, Stack, Typography, keyframes } from "@mui/material";

const pulse = keyframes`
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(.92); opacity: .7; }
`;
const slide = keyframes`
  0% { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
`;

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
        bgcolor: fullPage ? "#F6F6F7" : "transparent",
        px: 3,
      }}
    >
      <Stack alignItems="center" spacing={2}>
        <Box sx={{ animation: `${pulse} 1.6s ease-in-out infinite` }}>
          <BrandMark size={48} />
        </Box>
        <Box sx={{ width: 140, height: 3, borderRadius: 9, bgcolor: "#E4E4E7", overflow: "hidden" }}>
          <Box
            sx={{
              width: "40%",
              height: "100%",
              borderRadius: 9,
              bgcolor: "#71717A",
              animation: `${slide} 1.1s ease-in-out infinite`,
            }}
          />
        </Box>
        <Typography sx={{ color: "#71717A", fontWeight: 600, fontSize: 13.5 }}>{label}</Typography>
      </Stack>
    </Box>
  );
}
