"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import * as React from "react";
import { NextAppDirEmotionCacheProvider } from "./EmotionCache";
import { FitAboveKeyboard } from "./FitAboveKeyboard";
import theme from "./theme";
import { WheelLeavesNumbers } from "./WheelLeavesNumbers";

export function ThemeRegistry({ children }: { children: React.ReactNode }) {
  return (
    <NextAppDirEmotionCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <FitAboveKeyboard />
        <WheelLeavesNumbers />
        {children}
      </ThemeProvider>
    </NextAppDirEmotionCacheProvider>
  );
}
