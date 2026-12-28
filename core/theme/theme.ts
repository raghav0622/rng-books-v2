"use client";

import AppFont from "@/app/fonts/fonts";
import { alpha, createTheme } from "@mui/material/styles";
import { createElement } from "react";
import { focusFirstField } from "../utils/focusFirstField";
import { Arrow } from "./Arrow";
import { DRAWER, WINDOW_TIME, WindowTransition } from "./windowTransition";

const fontFamily = AppFont.style.fontFamily;

/**
 * The app's colours: warm stone greys, umber for what is pressed, and RNG's
 * brass for the few things that lead. Green and red mean Dr and Cr, nothing else.
 */
export const tokens = {
  ink: "#221D17",
  umber: "#5C4D3C",
  umberDeep: "#493C2E",
  brass: "#B0812E",
  /** Brass on umber. */
  brassLight: "#E6BE6E",
  /** Brass dark enough to read as small text. */
  bronze: "#7C5514",
  muted: "#756C5F",
  faint: "#9B9183",
  lineStrong: "#D5CFC3",
  /** The outline of what can be pressed or typed into, and when pointed at. */
  edge: "#DDD8CD",
  edgeStrong: "#C4BBAB",
  line: "#E6E2DA",
  wash: "#ECE9E3",
  hover: "#F5F3EF",
  soft: "#FAF9F7",
  bg: "#F6F5F2",
  paper: "#FFFFFF",
  umberGradient: "linear-gradient(165deg, #705F4A 0%, #4C3F30 100%)",
  shadowSm: "0 1px 2px rgba(52,40,20,.05)",
  shadowMd: "0 1px 2px rgba(52,40,20,.05), 0 8px 20px -12px rgba(52,40,20,.28)",
  shadowLg: "0 2px 6px rgba(52,40,20,.05), 0 20px 44px -16px rgba(52,40,20,.3)",
};

/** A final total's figure, ruled off with two lines as in a hand-kept ledger. */
export const ruledOff = { borderBottom: `3px double ${tokens.brass}`, pb: "1px" } as const;

const GREEN = "#1E6E4B";
const RED = "#A8382D";
const QUIET = "#5C5245";

/** A finger, not a mouse: small buttons are still big enough to hit. */
const TOUCH = "@media (pointer: coarse)";
const MOUSE = "@media (pointer: fine)";
const PHONE = `@media ${DRAWER}`;
const STILL = "@media (prefers-reduced-motion: reduce)";
const FOLLOWS = "@supports (animation-timeline: --window)";

/** What stands behind an open window. */
const SHADE = "rgba(43,34,20,.42)";

/** Phones: a drawer comes up from below the lower edge and goes back there. */
const drawerIn = `transform ${WINDOW_TIME.enter}ms cubic-bezier(.22,1,.36,1)`;
const drawerAway = {
  opacity: 1,
  transform: "translateY(calc(100% + 12px))",
  transition: `transform ${WINDOW_TIME.exit}ms cubic-bezier(.3,.2,.7,.8)`,
};
/** The bar at its top says that it can be pulled down. */
const grip = {
  content: '""',
  position: "absolute",
  zIndex: 2,
  top: 6,
  left: "calc(50% - 18px)",
  width: 36,
  height: 4,
  borderRadius: 2,
  backgroundColor: tokens.lineStrong,
  pointerEvents: "none",
} as const;

type Look = Record<string, unknown>;
/**
 * How a button looks at rest, pointed at and pressed. A finger leaves its
 * "pointed at" behind on the button, so that is only for a mouse.
 */
const press = (rest: Look, over: Look, down: Look) => ({
  ...rest,
  "&:hover": { ...over, "@media (hover: none)": rest },
  "&:active": down,
});
/** A leading button: lit from above, with an edge of its own colour. */
const solid = (top: string, bottom: string, deep: string, shade: string) =>
  press(
    {
      backgroundColor: bottom,
      backgroundImage: `linear-gradient(180deg, ${top}, ${bottom})`,
      boxShadow: `inset 0 0 0 1px ${alpha(shade, 0.3)}, inset 0 1px 0 1px rgba(255,255,255,.13), 0 1px 2px ${alpha(shade, 0.28)}`,
    },
    {
      backgroundColor: deep,
      backgroundImage: `linear-gradient(180deg, ${bottom}, ${deep})`,
      boxShadow: `inset 0 0 0 1px ${alpha(shade, 0.4)}, inset 0 1px 0 1px rgba(255,255,255,.1), 0 5px 12px -4px ${alpha(shade, 0.5)}`,
    },
    { backgroundColor: deep, backgroundImage: "none", boxShadow: `inset 0 1px 3px ${alpha(shade, 0.55)}` }
  );
const NOT_NOW = { backgroundColor: tokens.wash, backgroundImage: "none", color: tokens.faint, boxShadow: "none" };

/** What is chosen among a few: the period, DR or CR, account or ledger. */
export const chosen = {
  color: "#fff",
  backgroundColor: tokens.umber,
  backgroundImage: `linear-gradient(180deg, #6B5B48, #554635)`,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.13), 0 1px 2px rgba(52,40,20,.28)",
} as const;

/** DR takes from the book it is for, CR adds to it: red and green, as its balance. */
const side = (color: string, light: string) => ({ color, backgroundColor: light, backgroundImage: "none", boxShadow: `inset 0 0 0 1px ${alpha(color, 0.45)}` });

/** A box to type in that is not one of the library's. */
export const typeBox = {
  border: `1px solid ${tokens.edge}`,
  borderRadius: "8px",
  backgroundColor: "#fff",
  "&:focus-within": { borderColor: tokens.brass, boxShadow: `0 0 0 3px ${alpha(tokens.brass, 0.16)}` },
} as const;

/** The buttons of the top bar are of one height; on phones only their icon is left. */
export const barHeight = { height: 36, minHeight: 36, minWidth: 36, [TOUCH]: { height: 40, minHeight: 40, minWidth: 40 } } as const;
export const barButton = {
  ...barHeight,
  flexShrink: 0,
  whiteSpace: "nowrap",
  px: { xs: 0, sm: 1.75 },
  "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 }, ml: { xs: 0, sm: "-3px" } },
} as const;

/** A square button with an icon, standing by itself beside boxes and buttons. */
export const framed = {
  width: 40,
  height: 40,
  flexShrink: 0,
  color: tokens.ink,
  border: `1px solid ${tokens.edge}`,
  backgroundColor: "#fff",
  boxShadow: tokens.shadowSm,
  "&:hover": { borderColor: tokens.edgeStrong, backgroundColor: tokens.soft },
  "&.Mui-disabled": { boxShadow: "none", backgroundColor: "transparent" },
} as const;

/** The box of a tick; the tick itself is drawn once it is chosen. */
const Tick = () => createElement("i");
const drawn = (path: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 18' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='${path}'/%3E%3C/svg%3E")`;

/** A menu opens out of its button; on phones it is a drawer, where the thumb is. */
const menu = {
  borderRadius: 10,
  border: `1px solid ${tokens.line}`,
  boxShadow: tokens.shadowLg,
  marginTop: 6,
  transition: "transform .2s cubic-bezier(.22,1,.36,1), opacity .12s ease-out",
  "&[data-away]": { opacity: 0, transform: "scale(.96)", transition: "transform .12s ease-in, opacity .1s ease-in" },
  [PHONE]: {
    // Over what MUI works out for a menu at its button.
    top: "auto !important",
    left: "0 !important",
    right: 0,
    bottom: 0,
    width: "100%",
    minWidth: "0 !important",
    maxWidth: "none",
    maxHeight: "82%",
    margin: 0,
    padding: "18px 6px calc(8px + env(safe-area-inset-bottom))",
    border: 0,
    borderRadius: "16px 16px 0 0",
    transition: drawerIn,
    "&[data-away]": drawerAway,
    "&::before": grip,
  },
  [STILL]: { transition: "none !important" },
} as const;

const defaultTheme = createTheme({
  palette: {
    primary: { main: tokens.umber, dark: tokens.umberDeep, contrastText: "#fff" },
    secondary: { main: tokens.brass, contrastText: "#fff" },
    success: { main: GREEN, light: "#EDF5F0" },
    error: { main: RED, light: "#FAEFEC" },
    warning: { main: tokens.brass },
    info: { main: QUIET },
    background: { default: tokens.bg, paper: tokens.paper },
    text: { primary: tokens.ink, secondary: tokens.muted, disabled: tokens.faint },
    divider: tokens.line,
    action: {
      active: QUIET,
      hover: alpha(tokens.umber, 0.055),
      hoverOpacity: 0.055,
      selected: alpha(tokens.umber, 0.085),
      focus: alpha(tokens.umber, 0.085),
      disabled: "#B5AC9D",
      disabledBackground: tokens.wash,
    },
  },
  shape: { borderRadius: 3 },
  typography: {
    fontFamily,
    h3: { fontWeight: 700, letterSpacing: "-0.03em" },
    h4: { fontWeight: 700, letterSpacing: "-0.025em" },
    h5: { fontWeight: 700, letterSpacing: "-0.02em" },
    h6: { fontWeight: 700, letterSpacing: "-0.015em" },
    subtitle1: { fontWeight: 600 },
    button: { fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: tokens.bg,
          fontVariantNumeric: "tabular-nums",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        },
        "::selection": { background: alpha(tokens.brassLight, 0.45) },
        // Pulling down inside an open window must not reload the page.
        "html:has(.MuiModal-root)": { overscrollBehavior: "none" },
        // iPhones zoom into a box whose letters are smaller than this.
        [TOUCH]: { "input, textarea, select": { fontSize: "16px !important" } },
        // Small arrows in a number box change an amount by one rupee.
        "input[type=number]": { MozAppearance: "textfield" },
        "input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button": { WebkitAppearance: "none", margin: 0 },
        // A clear ring for keyboard users only (mouse clicks show none).
        ":focus-visible": { outline: `2px solid ${tokens.brass}`, outlineOffset: 2 },
        "[data-entry-row]": { outline: "none", scrollMarginBlock: 72 },
        "[data-entry-row]:focus-visible": {
          outline: `2px solid ${tokens.brass}`,
          outlineOffset: -2,
          backgroundColor: alpha(tokens.brass, 0.07),
        },
        ".MuiInputBase-input:focus-visible, .MuiInputBase-root:focus-visible": {
          outline: "none",
        },
        ".MuiButtonBase-root.Mui-focusVisible": {
          outline: `2px solid ${tokens.brass}`,
          outlineOffset: 2,
        },
        ".MuiMenuItem-root.Mui-focusVisible, .MuiListItemButton-root.Mui-focusVisible, .MuiTableRow-root.Mui-focusVisible": {
          outlineOffset: -2,
        },
        "*::-webkit-scrollbar": { width: 10, height: 10 },
        "*::-webkit-scrollbar-thumb": {
          background: tokens.lineStrong,
          borderRadius: 10,
          border: "3px solid transparent",
          backgroundClip: "content-box",
        },
      },
    },
    // A press dims the button for a moment, as phones do, instead of a ripple.
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        // Browsers give a button its own font; words put straight into one keep the app's.
        root: { fontFamily: "inherit", "&:active": { opacity: 0.72 } },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: 38,
          padding: "6px 15px",
          borderRadius: 8,
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.3,
          letterSpacing: 0,
          transition: "background-color .15s, border-color .15s, box-shadow .15s, transform .1s",
          "&:active": { opacity: 1, transform: "scale(.98)" },
          [STILL]: { "&:active": { transform: "none" } },
          [TOUCH]: { minHeight: 44 },
        },
        sizeSmall: { minHeight: 32, padding: "4px 12px", fontSize: 13, [TOUCH]: { minHeight: 38, fontSize: 13.5 } },
        sizeLarge: { minHeight: 44, padding: "8px 20px", fontSize: 15, [TOUCH]: { minHeight: 48 } },
        startIcon: { marginLeft: -3, marginRight: 7, "& > *:nth-of-type(1)": { fontSize: 18 } },
        endIcon: { marginRight: -3, marginLeft: 7, "& > *:nth-of-type(1)": { fontSize: 18 } },
        contained: { "&.Mui-disabled": NOT_NOW },
        containedPrimary: {
          ...solid("#6E5E4A", "#574837", tokens.umberDeep, "#2E2212"),
          "& .MuiButton-startIcon, & .MuiButton-endIcon": { color: tokens.brassLight },
          "&.Mui-disabled .MuiButton-startIcon, &.Mui-disabled .MuiButton-endIcon": { color: "inherit" },
        },
        // Brass leads where the ground is umber already.
        containedSecondary: { color: "#2E2212", ...solid("#EECB84", "#DFB565", "#D2A651", "#6B4A12") },
        containedError: solid("#B8483C", "#9C3227", "#842A21", "#3F0F0A"),
        outlined: {
          padding: "5px 14px",
          ...press(
            { borderColor: tokens.edge, backgroundColor: "#fff", boxShadow: tokens.shadowSm },
            { borderColor: tokens.edgeStrong, backgroundColor: tokens.soft, boxShadow: "0 2px 5px -1px rgba(52,40,20,.12)" },
            { borderColor: tokens.edgeStrong, backgroundColor: tokens.hover, boxShadow: "inset 0 1px 2px rgba(52,40,20,.1)" }
          ),
          color: tokens.ink,
          "& .MuiButton-startIcon": { color: tokens.umber },
          "&.Mui-disabled": { borderColor: tokens.line, backgroundColor: "transparent", boxShadow: "none" },
          "&.Mui-disabled .MuiButton-startIcon": { color: "inherit" },
        },
        outlinedSizeSmall: { padding: "3px 11px" },
        outlinedError: {
          color: RED,
          "& .MuiButton-startIcon": { color: "inherit" },
          "&:hover": { borderColor: alpha(RED, 0.45), backgroundColor: "#FAEFEC" },
        },
        text: press({}, { backgroundColor: alpha(tokens.umber, 0.07) }, { backgroundColor: alpha(tokens.umber, 0.11) }),
        textError: { "&:hover": { backgroundColor: "#FAEFEC" } },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 8, "&:active": { opacity: 1, backgroundColor: alpha(tokens.umber, 0.11) } },
        sizeSmall: { [TOUCH]: { minWidth: 36, minHeight: 36 } },
      },
    },
    // One of a few: a white track with the chosen one filled, as the period of a book.
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          gap: 3,
          padding: 3,
          border: `1px solid ${tokens.edge}`,
          borderRadius: 9,
          backgroundColor: "#fff",
          "& .MuiToggleButtonGroup-grouped.MuiToggleButtonGroup-grouped": { margin: 0, border: 0, borderRadius: 6 },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: QUIET,
          fontWeight: 600,
          lineHeight: 1.3,
          textTransform: "none",
          transition: "background-color .15s, color .15s",
          "&:hover": { backgroundColor: tokens.hover, "@media (hover: none)": { backgroundColor: "transparent" } },
          "&.Mui-selected, &.Mui-selected:hover": chosen,
          "&&.Mui-selected[value=DR]": side(RED, "#FAEFEC"),
          "&&.Mui-selected[value=CR]": side(GREEN, "#EDF5F0"),
        },
        sizeSmall: { minHeight: 28, padding: "4px 11px", fontSize: 13, [TOUCH]: { minHeight: 36, fontSize: 14 } },
        sizeLarge: { minHeight: 40, padding: "6px 16px", fontSize: 14 },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: { width: 60, height: 38, padding: "7px 11px", flexShrink: 0 },
        switchBase: {
          top: 7,
          left: 11,
          padding: 3,
          color: "#fff",
          transition: "transform .2s cubic-bezier(.22,1,.36,1)",
          "&:hover": { backgroundColor: "transparent !important" },
          "&.Mui-checked": { transform: "translateX(14px)" },
          "&.Mui-checked + .MuiSwitch-track": { opacity: 1, backgroundColor: tokens.umber },
          "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.5 },
          "&.Mui-focusVisible": { outline: "none", "& + .MuiSwitch-track": { outline: `2px solid ${tokens.brass}`, outlineOffset: 2 } },
        },
        colorPrimary: { "&.Mui-checked": { color: "#fff" }, "&.Mui-disabled": { color: "#fff" } },
        thumb: { width: 18, height: 18, boxShadow: "0 1px 2px rgba(40,30,14,.35), 0 0 0 .5px rgba(40,30,14,.08)" },
        track: { borderRadius: 12, opacity: 1, backgroundColor: "#CFC8BA", transition: "background-color .2s" },
        sizeSmall: {
          width: 54,
          height: 32,
          padding: "6px 11px",
          "& .MuiSwitch-switchBase": { top: 6, left: 11, padding: 3, "&.Mui-checked": { transform: "translateX(12px)" } },
          "& .MuiSwitch-thumb": { width: 14, height: 14 },
        },
      },
    },
    MuiCheckbox: {
      defaultProps: { icon: createElement(Tick), checkedIcon: createElement(Tick), indeterminateIcon: createElement(Tick) },
      styleOverrides: {
        root: {
          padding: 8,
          borderRadius: 8,
          "&:hover": { backgroundColor: "transparent" },
          "& i": {
            display: "block",
            width: 18,
            height: 18,
            borderRadius: 5,
            backgroundColor: "#fff",
            backgroundPosition: "center",
            boxShadow: "inset 0 0 0 1.5px #B9B0A0",
            transition: "background-color .12s, box-shadow .12s",
          },
          "&:hover i": { boxShadow: `inset 0 0 0 1.5px ${tokens.umber}` },
          "&.Mui-checked i, &.MuiCheckbox-indeterminate i": { backgroundColor: tokens.umber, boxShadow: "none" },
          "&.Mui-checked i": { backgroundImage: drawn("M4.8 9.4l2.8 2.8 5.6-6") },
          "&.MuiCheckbox-indeterminate i": { backgroundImage: drawn("M5.2 9h7.6") },
          "&.Mui-disabled i": { opacity: 0.5 },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: tokens.shadowSm,
          border: `1px solid ${tokens.line}`,
          backgroundImage: "none",
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { focusHighlight: { backgroundColor: tokens.umber } },
    },
    MuiPaper: {
      styleOverrides: { root: { backgroundImage: "none" } },
    },
    MuiMenu: { styleOverrides: { paper: menu } },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          margin: "1px 5px",
          fontWeight: 500,
          fontSize: 14,
          [TOUCH]: { fontSize: 15 },
          [PHONE]: { minHeight: 50, padding: "8px 12px", borderRadius: 10, fontSize: 16 },
        },
      },
    },
    MuiDialog: {
      // Every form opens with the cursor in its first box.
      defaultProps: {
        TransitionComponent: WindowTransition,
        transitionDuration: WINDOW_TIME,
        TransitionProps: { onEntered: (node: HTMLElement) => focusFirstField(node) },
      },
      styleOverrides: {
        container: {
          alignItems: "flex-start",
          // Phones: a sheet at the bottom, where the thumb is, above the keyboard.
          [PHONE]: {
            alignItems: "flex-end",
            position: "relative",
            top: "var(--seen-top, 0px)",
            height: "var(--seen-height, 100%)",
          },
        },
        paper: {
          borderRadius: 14,
          marginTop: 48,
          // What is in it can be longer than the window: a line then shows where it goes on
          // (see DialogTitle and DialogActions). Browsers that cannot follow a scroll show none.
          timelineScope: "--window",
          "@keyframes rng-more-above": { from: { boxShadow: "0 1px 0 transparent" }, to: { boxShadow: `0 1px 0 ${tokens.line}` } },
          "@keyframes rng-more-below": { from: { boxShadow: `0 -1px 0 ${tokens.line}` }, to: { boxShadow: "0 -1px 0 transparent" } },
          boxShadow: "0 0 0 1px rgba(52,40,20,.06), 0 32px 80px -24px rgba(40,30,14,.5)",
          transition: "transform .26s cubic-bezier(.22,1,.36,1), opacity .16s ease-out",
          "[data-away] > &": {
            opacity: 0,
            transform: "translateY(14px) scale(.985)",
            transition: "transform .16s ease-in, opacity .14s ease-in",
          },
          [PHONE]: {
            margin: 0,
            width: "100%",
            maxWidth: "100% !important",
            maxHeight: "calc(100% - 20px)",
            borderRadius: "16px 16px 0 0",
            paddingBottom: "env(safe-area-inset-bottom)",
            transition: drawerIn,
            "[data-away] > &": drawerAway,
            "&::before": grip,
          },
          [STILL]: { transition: "none !important" },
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
        root: { scrollTimeline: "--window block", [PHONE]: { paddingLeft: 14, paddingRight: 14 } },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          // In line with what is above them.
          padding: "8px 24px 20px",
          [FOLLOWS]: { animation: "rng-more-below 1ms linear both", animationTimeline: "--window", animationRange: "calc(100% - 16px) 100%", paddingTop: 12 },
          "& > .MuiButton-text:not(.MuiButton-textError)": { color: QUIET },
          [PHONE]: {
            padding: "10px 14px 14px",
            gap: 8,
            flexWrap: "wrap",
            "& > *": { marginLeft: "0 !important" },
            "& > .MuiButton-root": { flex: "1 1 auto", minHeight: 44 },
          },
        },
      },
    },
    MuiPopover: {
      defaultProps: { TransitionComponent: WindowTransition },
      styleOverrides: { root: { [PHONE]: { "& > .MuiBackdrop-root": { backgroundColor: SHADE } } }, paper: menu },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          // The soft blur costs a phone too much while a drawer moves.
          "&:not(.MuiBackdrop-invisible)": { backgroundColor: SHADE, backdropFilter: "blur(2px)", [PHONE]: { backdropFilter: "none" } },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontWeight: 700,
          fontSize: "1.2rem",
          letterSpacing: "-0.015em",
          // Room for the close button; smaller on phones.
          paddingRight: 60,
          [FOLLOWS]: { position: "relative", zIndex: 1, animation: "rng-more-above 1ms linear both", animationTimeline: "--window", animationRange: "0px 16px" },
          [PHONE]: { fontSize: "1.05rem", paddingLeft: 14, paddingRight: 52 },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: "#fff",
          "& .MuiOutlinedInput-notchedOutline": { borderColor: tokens.edge },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#BDB4A4" },
          // Small boxes speak as loudly as the lines around them. On phones 16: smaller ones make iPhones zoom in.
          "&.MuiInputBase-sizeSmall": { [MOUSE]: { fontSize: 14, "& legend": { fontSize: "0.82em" } } },
          "&.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(tokens.brass, 0.16)}` },
          "&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: tokens.brass, borderWidth: 1.5 },
        },
        multiline: { padding: "12.5px 14px" },
        input: { "&:not(.MuiInputBase-inputSizeSmall, .MuiInputBase-inputMultiline, .MuiAutocomplete-input)": { paddingTop: 12.5, paddingBottom: 12.5 } },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        outlined: {
          "&:not(.MuiInputLabel-shrink, .MuiInputLabel-sizeSmall)": { transform: "translate(14px, 12.5px) scale(1)" },
          "&.MuiInputLabel-sizeSmall": { [MOUSE]: { fontSize: 14, "&.MuiInputLabel-shrink": { transform: "translate(14px, -8px) scale(.82)" } } },
        },
      },
    },
    MuiSelect: {
      defaultProps: { IconComponent: Arrow },
      styleOverrides: { icon: { right: 10, top: "calc(50% - 10px)", fontSize: 20, color: tokens.muted } },
    },
    MuiAutocomplete: {
      defaultProps: { popupIcon: createElement(Arrow) },
      styleOverrides: {
        root: { "& .MuiOutlinedInput-root:not(.MuiInputBase-sizeSmall)": { paddingTop: 4.5, paddingBottom: 4.5 } },
        popupIndicator: { color: tokens.muted },
        paper: { marginTop: 5, marginBottom: 5, border: `1px solid ${tokens.line}`, borderRadius: 10, boxShadow: tokens.shadowLg },
        listbox: { padding: 5 },
        option: {
          minHeight: "36px !important",
          borderRadius: 6,
          fontSize: 14,
          fontWeight: 500,
          [TOUCH]: { minHeight: "44px !important", fontSize: 16 },
          "&.Mui-focused": { backgroundColor: `${tokens.hover} !important` },
          "&[aria-selected=true]": { backgroundColor: `${tokens.wash} !important` },
        },
        groupLabel: { top: -5, padding: "0 11px", lineHeight: "30px", fontSize: 12.5, fontWeight: 600, color: tokens.muted },
        groupUl: { "& .MuiAutocomplete-option": { paddingLeft: 11 } },
        noOptions: { fontSize: 14 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 6 },
        clickable: { borderRadius: 8, [TOUCH]: { height: 36, fontSize: 14, "& .MuiChip-label": { paddingLeft: 12, paddingRight: 12 } } },
        outlined: { borderColor: tokens.edge, backgroundColor: "#fff" },
        filled: { "&.MuiChip-colorDefault": { backgroundColor: tokens.wash } },
        deleteIcon: { color: "#A69D8F", "&:hover": { color: QUIET } },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: tokens.umberDeep,
          fontSize: 12,
          fontWeight: 500,
          borderRadius: 6,
          padding: "6px 10px",
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 10, border: "1px solid", fontWeight: 500 },
        action: { whiteSpace: "nowrap" },
        standardInfo: { color: "#43382C", backgroundColor: tokens.hover, borderColor: tokens.line, "& .MuiAlert-icon": { color: tokens.umber } },
        standardSuccess: { color: "#17553A", backgroundColor: "#EDF5F0", borderColor: alpha(GREEN, 0.2), "& .MuiAlert-icon": { color: GREEN } },
        standardWarning: { color: "#5F430F", backgroundColor: "#FBF5E7", borderColor: alpha(tokens.brass, 0.3), "& .MuiAlert-icon": { color: tokens.brass } },
        standardError: { color: "#862C23", backgroundColor: "#FAEFEC", borderColor: alpha(RED, 0.2), "& .MuiAlert-icon": { color: RED } },
      },
    },
    MuiSnackbar: {
      styleOverrides: {
        // Above the bar at the lower edge of a phone.
        anchorOriginBottomCenter: { bottom: 24, "@media (max-width:899.95px)": { bottom: "calc(80px + env(safe-area-inset-bottom))" } },
      },
    },
    MuiSnackbarContent: {
      styleOverrides: { root: { backgroundColor: tokens.umberDeep, borderRadius: 10, fontWeight: 500, boxShadow: tokens.shadowLg } },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-root": {
            fontWeight: 600,
            fontSize: 12.5,
            color: tokens.muted,
            backgroundColor: tokens.soft,
            borderBottomColor: tokens.lineStrong,
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: { root: { height: 3, borderRadius: 3 }, colorPrimary: { backgroundColor: tokens.wash }, barColorPrimary: { backgroundColor: tokens.brass } },
    },
    MuiTableCell: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 8 } },
    },
  },
});

export default defaultTheme;
