"use client";

import AppFont from "@/app/fonts/fonts";
import { alpha, createTheme } from "@mui/material/styles";
import { focusFirstField } from "../utils/focusFirstField";
import { DialogTransition, MenuTransition } from "./dialogTransition";

const fontFamily = AppFont.style.fontFamily;

/** Design tokens shared by the theme and a few hand-styled surfaces. */
export const tokens = {
  ink: "#18181B",
  ink2: "#27272A",
  iris: "#52525B",
  irisDeep: "#3F3F46",
  mint: "#52525B",
  coral: "#B42318",
  amber: "#F59E0B",
  bg: "#F6F6F7",
  paper: "#FFFFFF",
  line: "#E4E4E7",
  text: "#18181B",
  muted: "#71717A",
  brandGradient: "linear-gradient(135deg, #A1A1AA 0%, #71717A 100%)",
  inkGradient: "linear-gradient(180deg, #F4F4F5 0%, #E4E4E7 100%)",
  shadowSm: "0 1px 2px rgba(16,24,64,.06), 0 1px 3px rgba(16,24,64,.05)",
  shadowMd: "0 4px 14px -4px rgba(16,24,64,.12), 0 2px 4px rgba(16,24,64,.04)",
  shadowLg: "0 18px 40px -12px rgba(0,0,0,.18)",
};

/** A finger, not a mouse: small buttons are still big enough to hit. */
const TOUCH = "@media (pointer: coarse)";

const defaultTheme = createTheme({
  palette: {
    primary: { main: tokens.iris, dark: tokens.irisDeep, contrastText: "#fff" },
    secondary: { main: tokens.mint, contrastText: "#fff" },
    success: { main: "#15803D", light: "#EEF7F0" },
    error: { main: "#B42318", light: "#FBEFEE" },
    warning: { main: "#D97706" },
    info: { main: "#52525B" },
    background: { default: tokens.bg, paper: tokens.paper },
    text: { primary: tokens.text, secondary: tokens.muted },
    divider: tokens.line,
    action: { hover: alpha(tokens.iris, 0.06), selected: alpha(tokens.iris, 0.1) },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily,
    h3: { fontWeight: 800, letterSpacing: -1.2 },
    h4: { fontWeight: 800, letterSpacing: -0.8 },
    h5: { fontWeight: 700, letterSpacing: -0.4 },
    h6: { fontWeight: 700, letterSpacing: -0.2 },
    subtitle1: { fontWeight: 600 },
    overline: { fontWeight: 700, letterSpacing: 1.2 },
    button: { fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: tokens.bg,
          fontFeatureSettings: '"tnum" 1, "cv11" 1',
          WebkitFontSmoothing: "antialiased",
        },
        "::selection": { background: alpha(tokens.iris, 0.18) },
        // Pulling down inside an open window must not reload the page.
        "html:has(.MuiDialog-root)": { overscrollBehavior: "none" },
        // iPhones zoom into a box whose letters are smaller than this.
        [TOUCH]: { "input, textarea, select": { fontSize: "16px !important" } },
        // Small arrows in a number box change an amount by one rupee.
        "input[type=number]": { MozAppearance: "textfield" },
        "input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button": { WebkitAppearance: "none", margin: 0 },
        // A clear ring for keyboard users only (mouse clicks show none).
        ":focus-visible": { outline: "2px solid #3F3F46", outlineOffset: 2 },
        "[data-entry-row]": { outline: "none", scrollMarginBlock: 72 },
        "[data-entry-row]:focus-visible": {
          outline: "2px solid #3F3F46",
          outlineOffset: -2,
          backgroundColor: alpha(tokens.iris, 0.08),
        },
        ".MuiInputBase-input:focus-visible, .MuiInputBase-root:focus-visible": {
          outline: "none",
        },
        ".MuiButtonBase-root.Mui-focusVisible": {
          outline: "2px solid #3F3F46",
          outlineOffset: 2,
        },
        ".MuiMenuItem-root.Mui-focusVisible, .MuiListItemButton-root.Mui-focusVisible, .MuiTableRow-root.Mui-focusVisible": {
          outlineOffset: -2,
        },
        "*::-webkit-scrollbar": { width: 10, height: 10 },
        "*::-webkit-scrollbar-thumb": {
          background: "#D4D4D8",
          borderRadius: 10,
          border: "3px solid transparent",
          backgroundClip: "content-box",
        },
      },
    },
    // Browsers give a button its own font; words put straight into one keep the app's.
    MuiButtonBase: { styleOverrides: { root: { fontFamily: "inherit" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, fontWeight: 600, letterSpacing: 0 },
        containedPrimary: {
          backgroundImage: "none",
          backgroundColor: "#52525B",
          boxShadow: "0 1px 2px rgba(0,0,0,.08)",
          "&:hover": {
            backgroundImage: "none",
            backgroundColor: "#3F3F46",
            boxShadow: "0 2px 6px rgba(0,0,0,.12)",
          },
        },
        outlined: {
          borderColor: tokens.line,
          backgroundColor: "#fff",
          color: tokens.text,
          "&:hover": { borderColor: alpha(tokens.iris, 0.4), backgroundColor: alpha(tokens.iris, 0.04) },
        },
        sizeSmall: { padding: "5px 12px", [TOUCH]: { minHeight: 38 } },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { borderRadius: 10 }, sizeSmall: { [TOUCH]: { minWidth: 36, minHeight: 36 } } },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 18,
          boxShadow: tokens.shadowSm,
          border: `1px solid ${tokens.line}`,
          backgroundImage: "none",
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { focusHighlight: { backgroundColor: tokens.iris } },
    },
    MuiPaper: {
      styleOverrides: { root: { backgroundImage: "none" } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 14,
          border: `1px solid ${tokens.line}`,
          boxShadow: tokens.shadowLg,
          marginTop: 6,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { borderRadius: 8, margin: "2px 6px", fontWeight: 500, fontSize: 14, [TOUCH]: { fontSize: 15 } },
      },
    },
    MuiDialog: {
      // Every form opens with the cursor in its first box.
      defaultProps: {
        TransitionComponent: DialogTransition,
        TransitionProps: { onEntered: (node: HTMLElement) => focusFirstField(node) },
      },
      styleOverrides: {
        container: {
          alignItems: "flex-start",
          // Phones: a sheet at the bottom, where the thumb is, above the keyboard.
          "@media (max-width: 599.95px)": {
            alignItems: "flex-end",
            position: "relative",
            top: "var(--seen-top, 0px)",
            height: "var(--seen-height, 100%)",
          },
        },
        paper: {
          borderRadius: 20,
          marginTop: 48,
          boxShadow: "0 30px 80px -20px rgba(11,16,32,.45)",
          "@media (max-width: 599.95px)": {
            margin: 0,
            width: "100%",
            maxWidth: "100% !important",
            maxHeight: "calc(100% - 20px)",
            borderRadius: "18px 18px 0 0",
            paddingBottom: "env(safe-area-inset-bottom)",
          },
          // Phone on its side: little height, so start at the top.
          "@media (orientation: landscape) and (max-height: 500px)": {
            marginTop: 8,
            maxHeight: "calc(100% - 16px)",
          },
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: { "@media (max-width: 599.95px)": { paddingLeft: 14, paddingRight: 14 } },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          "@media (max-width: 599.95px)": {
            padding: "10px 14px 14px",
            gap: 8,
            flexWrap: "wrap",
            "& > *": { marginLeft: "0 !important" },
            "& > .MuiButton-root": { flex: "1 1 auto", minHeight: 44 },
          },
        },
      },
    },
    MuiPopover: { defaultProps: { TransitionComponent: MenuTransition } },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          "&:not(.MuiBackdrop-invisible)": {
            backgroundColor: "rgba(11,16,32,.45)",
            backdropFilter: "blur(3px)",
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontWeight: 800,
          fontSize: "1.2rem",
          letterSpacing: -0.3,
          // Room for the close button; smaller on phones.
          "@media (max-width: 599.95px)": { fontSize: "1.05rem", paddingLeft: 14, paddingRight: 48 },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: "#fff",
          "& .MuiOutlinedInput-notchedOutline": { borderColor: tokens.line },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: alpha(tokens.iris, 0.45) },
          "&.Mui-focused": { boxShadow: `0 0 0 4px ${alpha(tokens.iris, 0.12)}` },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 8 },
        clickable: { [TOUCH]: { height: 34, fontSize: 14, "& .MuiChip-label": { paddingLeft: 11, paddingRight: 11 } } },
        outlined: { borderColor: tokens.line, backgroundColor: "#fff" },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: "#3F3F46",
          fontSize: 12,
          fontWeight: 500,
          borderRadius: 8,
          padding: "6px 10px",
        },
      },
    },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: 12 }, action: { whiteSpace: "nowrap" } },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-root": {
            fontWeight: 700,
            fontSize: 12,
            textTransform: "uppercase",
            letterSpacing: 0.6,
            color: tokens.muted,
            backgroundColor: "#FAFAFA",
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 10 } },
    },
  },
});

export default defaultTheme;
