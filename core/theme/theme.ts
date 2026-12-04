"use client";

import GoogleInterFont from "@/app/fonts/fonts";
import { createTheme } from "@mui/material/styles";

const fontFamily = GoogleInterFont.style.fontFamily;

const defaultTheme = createTheme({
  palette: {
    primary: { main: "#1f3a5f" },
    secondary: { main: "#0f766e" },
    success: { main: "#157a4a" },
    error: { main: "#b42318" },
    warning: { main: "#b54708" },
    background: { default: "#f3f0e8", paper: "#fffcf7" },
    text: { primary: "#1c2430", secondary: "#5e6872" },
    divider: "#e4ddd0",
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily,
    h4: { fontWeight: 700, letterSpacing: -0.4 },
    h5: { fontWeight: 700, letterSpacing: -0.3 },
    h6: { fontWeight: 700 },
    button: { fontWeight: 600 },
    body1: { fontFamily },
    body2: { fontFamily },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#f3f0e8",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          borderRadius: 10,
          fontWeight: 600,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: "none",
          border: "1px solid #e4ddd0",
          backgroundImage: "none",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        container: {
          alignItems: "flex-start",
        },
        paper: {
          borderRadius: 16,
          marginTop: 48,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: "#fff",
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-root": {
            fontWeight: 700,
            color: "#5e6872",
            backgroundColor: "#f7f4ee",
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: "#e4ddd0",
        },
      },
    },
  },
});

export default defaultTheme;
