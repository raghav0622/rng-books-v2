"use client";

import { Tips } from "@/components/ui/Tips";
import { CacheProvider } from "@emotion/react";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import * as React from "react";
import { cache } from "./cache";
import { FitAboveKeyboard } from "./FitAboveKeyboard";
import theme from "./theme";
import { WheelLeavesNumbers } from "./WheelLeavesNumbers";

export function ThemeRegistry({ children }: { children: React.ReactNode }) {
  return (
    <CacheProvider value={cache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <FitAboveKeyboard />
        <WheelLeavesNumbers />
        <Tips />
        {children}
      </ThemeProvider>
    </CacheProvider>
  );
}
