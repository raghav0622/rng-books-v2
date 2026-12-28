"use client";

import AppFont from "@/app/fonts/fonts";
import { alpha, createTheme } from "@mui/material/styles";
import { createElement } from "react";
import { focusFirstField } from "../utils/focusFirstField";
import { Arrow } from "./Arrow";
import { GREEN, GREEN_LIGHT, RED, RED_LIGHT, tokens } from "./tokens";
import { DRAWER, WINDOW_TIME, WindowTransition } from "./windowTransition";

export { GREEN_LIGHT, RED_LIGHT, tokens } from "./tokens";

const fontFamily = AppFont.style.fontFamily;

/** Titles are heavy and narrow, sums of money a little less so: long ones still fit. */
export const heading = { fontWeight: 750, fontStretch: "84%", lineHeight: 1.08, letterSpacing: "-0.01em" } as const;
export const figure = { fontWeight: 650, fontStretch: "88%" } as const;

/** A final total's figure, ruled off with two lines as in a hand-kept ledger. */
export const ruledOff = { borderBottom: `3px double ${tokens.ink}`, pb: "1px" } as const;

/** A finger, not a mouse: small buttons are still big enough to hit. */
const TOUCH = "@media (pointer: coarse)";
const MOUSE = "@media (pointer: fine)";
const PHONE = `@media ${DRAWER}`;
const STILL = "@media (prefers-reduced-motion: reduce)";
const FOLLOWS = "@supports (animation-timeline: --window)";

/** What stands behind an open window. */
const SHADE = "rgba(44,40,36,.4)";

/** Every window is a drawer: phones pull it up from the lower edge, larger screens from the side. */
const drawerIn = `transform ${WINDOW_TIME.enter}ms cubic-bezier(.22,1,.36,1)`;
const drawerAway = (way: string) => ({
  opacity: 1,
  transform: way,
  transition: `transform ${WINDOW_TIME.exit}ms cubic-bezier(.3,.2,.7,.8)`,
});
const BELOW = drawerAway("translateY(calc(100% + 12px))");
const ASIDE = drawerAway("translateX(calc(100% + 12px))");
/** The bar at its top says that it can be pulled down. */
const grip = {
  content: '""',
  position: "absolute",
  zIndex: 2,
  top: 7,
  left: "calc(50% - 21px)",
  width: 42,
  height: 5,
  borderRadius: 3,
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
const NOT_NOW = { backgroundColor: tokens.softOver, color: tokens.faint };

/** What is chosen among a few: the period, account or ledger. */
export const chosen = { color: "#fff", backgroundColor: tokens.earth } as const;

/** DR takes from the book it is for, CR adds to it: red and green, as its balance. */
const side = (color: string, light: string) => ({ color, backgroundColor: light, boxShadow: `inset 0 0 0 1.5px ${alpha(color, 0.5)}` });

/** A box while it is typed in. */
const typedIn = { backgroundColor: "#fff", boxShadow: `inset 0 0 0 2px ${tokens.ink}` } as const;
/** A box to type in that is not one of the library's. */
export const typeBox = { borderRadius: "12px", backgroundColor: tokens.soft, "&:focus-within": typedIn } as const;

/** The buttons of the top bar are of one height; on phones only their icon is left. */
export const barHeight = { height: 36, minHeight: 36, minWidth: 36, [TOUCH]: { height: 40, minHeight: 40, minWidth: 40 } } as const;
export const barButton = {
  ...barHeight,
  flexShrink: 0,
  whiteSpace: "nowrap",
  px: { xs: 0, sm: 1.75 },
  "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 }, ml: { xs: 0, sm: "-3px" } },
} as const;

/**
 * How far from the lower edge of the window something floats that stays in view
 * while a page is read: over the bar of a phone, and over a note standing there.
 */
export const aboveEdge = { xs: "calc(76px + var(--note, 0px) + env(safe-area-inset-bottom))", md: "calc(14px + var(--note, 0px))" } as const;

/** The white bar at the top: it has a line below it as soon as something has gone under it. */
export const topBar = {
  backgroundColor: "#fff",
  "@supports (animation-timeline: scroll())": {
    animation: "rng-under linear both",
    animationTimeline: "scroll()",
    animationRange: "0px 8px",
    "@keyframes rng-under": { from: { boxShadow: "0 1px 0 transparent" }, to: { boxShadow: `0 1px 0 ${tokens.line}` } },
  },
} as const;

/** A square button with an icon, standing by itself beside boxes and buttons. */
export const framed = {
  width: 40,
  height: 40,
  flexShrink: 0,
  color: tokens.ink,
  borderRadius: "12px",
  backgroundColor: tokens.soft,
  "&:hover": { backgroundColor: tokens.softOver },
} as const;

/** Lines that belong together: white cards on a soft ground. */
export const tray = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "3px", padding: "5px", borderRadius: "16px", backgroundColor: tokens.soft } as const;
export const trayLine = { borderRadius: "11px", backgroundColor: "#fff" } as const;

/** The box of a tick; the tick itself is drawn once it is chosen. */
const Tick = () => createElement("i");
const drawn = (path: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 18 18' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='${path}'/%3E%3C/svg%3E")`;

/** A menu opens out of its button; on phones it is a drawer, where the thumb is. */
const menu = {
  borderRadius: 16,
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
    padding: "20px 8px calc(10px + env(safe-area-inset-bottom))",
    borderRadius: "26px 26px 0 0",
    transition: drawerIn,
    "&[data-away]": BELOW,
    "&::before": grip,
  },
  [STILL]: { transition: "none !important" },
} as const;

/** Under a label that stands in the box itself, at its top. */
const labelled = ".MuiInputLabel-root + &";

const defaultTheme = createTheme({
  palette: {
    primary: { main: tokens.ink, dark: tokens.inkSoft, contrastText: "#fff" },
    secondary: { main: tokens.sand, contrastText: "#2C2824" },
    success: { main: GREEN, light: GREEN_LIGHT },
    error: { main: RED, light: RED_LIGHT },
    warning: { main: tokens.amber },
    info: { main: tokens.inkSoft },
    background: { default: tokens.paper, paper: tokens.paper },
    text: { primary: tokens.ink, secondary: tokens.muted, disabled: tokens.faint },
    divider: tokens.line,
    action: {
      active: tokens.inkSoft,
      hover: alpha(tokens.ink, 0.045),
      hoverOpacity: 0.055,
      selected: alpha(tokens.sand, 0.2),
      focus: alpha(tokens.ink, 0.08),
      disabled: "#BAB4AB",
      disabledBackground: tokens.softOver,
    },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily,
    fontWeightRegular: 500,
    fontWeightMedium: 600,
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 600 },
    button: { fontWeight: 600, textTransform: "none" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: tokens.paper,
          fontVariantNumeric: "tabular-nums lining-nums",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        },
        "::selection": { background: "#E6DFD2" },
        // See components/ui/Amount.
        ".paise": { opacity: 0.6, fontSize: "0.84em" },
        ".drcr": { fontSize: "0.8em", fontWeight: 650 },
        // The room a note at the lower edge takes: see aboveEdge and core/layout/OfflineNote.
        "body:has([data-note])": { "--note": "44px" },
        // Pulling down inside an open window must not reload the page.
        "html:has(.MuiModal-root)": { overscrollBehavior: "none" },
        // iPhones zoom into a box whose letters are smaller than this.
        [TOUCH]: { "input, textarea, select": { fontSize: "16px !important" } },
        // Small arrows in a number box change an amount by one rupee.
        "input[type=number]": { MozAppearance: "textfield" },
        "input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button": { WebkitAppearance: "none", margin: 0 },
        // A clear ring for keyboard users only (mouse clicks show none).
        ":focus-visible": { outline: `2px solid ${tokens.ink}`, outlineOffset: 2 },
        "[data-entry-row]": { outline: "none", scrollMarginBlock: 72 },
        "[data-entry-row]:focus-visible": {
          outline: `2px solid ${tokens.ink}`,
          outlineOffset: -2,
          backgroundColor: tokens.glow,
        },
        ".MuiInputBase-input:focus-visible, .MuiInputBase-root:focus-visible": {
          outline: "none",
        },
        ".MuiButtonBase-root.Mui-focusVisible": {
          outline: `2px solid ${tokens.ink}`,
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
          minHeight: 40,
          padding: "6px 16px",
          borderRadius: 13,
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.3,
          letterSpacing: 0,
          transition: "background-color .15s, transform .1s",
          "&:active": { opacity: 1, transform: "scale(.97)" },
          [STILL]: { "&:active": { transform: "none" } },
          [TOUCH]: { minHeight: 44 },
        },
        sizeSmall: { minHeight: 34, padding: "4px 12px", borderRadius: 11, fontSize: 13.5, [TOUCH]: { minHeight: 40, fontSize: 14 } },
        sizeLarge: { minHeight: 48, padding: "8px 22px", borderRadius: 16, fontSize: 17, fontWeight: 700, fontStretch: "92%", [TOUCH]: { minHeight: 52 } },
        startIcon: { marginLeft: -3, marginRight: 7, "& > *:nth-of-type(1)": { fontSize: 18 } },
        endIcon: { marginRight: -3, marginLeft: 7, "& > *:nth-of-type(1)": { fontSize: 18 } },
        contained: { "&.Mui-disabled": NOT_NOW },
        containedPrimary: {
          ...press({ backgroundColor: tokens.earth }, { backgroundColor: tokens.earthOver }, { backgroundColor: tokens.earthOver }),
          "& .MuiButton-startIcon, & .MuiButton-endIcon": { color: tokens.sand },
          "&.Mui-disabled .MuiButton-startIcon, &.Mui-disabled .MuiButton-endIcon": { color: "inherit" },
        },
        // This one leads where the ground is dark or coloured already.
        containedSecondary: press({ backgroundColor: tokens.sand }, { backgroundColor: tokens.sandOver }, { backgroundColor: tokens.sandOver }),
        containedError: press({ backgroundColor: RED }, { backgroundColor: "#8B3930" }, { backgroundColor: "#8B3930" }),
        outlined: {
          ...press({ borderColor: "transparent", backgroundColor: tokens.soft }, { borderColor: "transparent", backgroundColor: tokens.softOver }, { backgroundColor: tokens.softOver }),
          padding: "5px 15px",
          color: tokens.ink,
          "&.Mui-disabled": { borderColor: "transparent", backgroundColor: tokens.pale },
        },
        outlinedSizeSmall: { padding: "3px 11px" },
        outlinedError: { color: RED, ...press({ backgroundColor: RED_LIGHT }, { backgroundColor: "#F2DDD8" }, { backgroundColor: "#F2DDD8" }) },
        text: press({}, { backgroundColor: tokens.soft }, { backgroundColor: tokens.softOver }),
        textError: press({}, { backgroundColor: RED_LIGHT }, { backgroundColor: "#F2DDD8" }),
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 11, "&:active": { opacity: 1, backgroundColor: alpha(tokens.ink, 0.1) } },
        sizeSmall: { [TOUCH]: { minWidth: 36, minHeight: 36 } },
      },
    },
    // One of a few, on a soft track.
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          gap: 3,
          padding: 3,
          borderRadius: 13,
          backgroundColor: tokens.soft,
          "& .MuiToggleButtonGroup-grouped.MuiToggleButtonGroup-grouped": { margin: 0, border: 0, borderRadius: 10 },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: tokens.inkSoft,
          fontWeight: 600,
          lineHeight: 1.3,
          textTransform: "none",
          transition: "background-color .15s, color .15s",
          "&:hover": { backgroundColor: tokens.softOver, "@media (hover: none)": { backgroundColor: "transparent" } },
          "&.Mui-selected, &.Mui-selected:hover": chosen,
          "&&.Mui-selected[value=DR]": side(RED, RED_LIGHT),
          "&&.Mui-selected[value=CR]": side(GREEN, GREEN_LIGHT),
        },
        sizeSmall: { minHeight: 30, padding: "4px 12px", fontSize: 13.5, [TOUCH]: { minHeight: 38, fontSize: 14 } },
        sizeLarge: { minHeight: 42, padding: "6px 16px", fontSize: 14 },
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
          "&.Mui-checked + .MuiSwitch-track": { opacity: 1, backgroundColor: tokens.earth },
          "&.Mui-disabled + .MuiSwitch-track": { opacity: 0.5 },
          "&.Mui-focusVisible": { outline: "none", "& + .MuiSwitch-track": { outline: `2px solid ${tokens.ink}`, outlineOffset: 2 } },
        },
        colorPrimary: { "&.Mui-checked": { color: "#fff" }, "&.Mui-disabled": { color: "#fff" } },
        thumb: { width: 18, height: 18, boxShadow: "0 1px 2px rgba(44,40,36,.35), 0 0 0 .5px rgba(44,40,36,.08)" },
        track: { borderRadius: 12, opacity: 1, backgroundColor: "#D2CDC5", transition: "background-color .2s" },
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
          borderRadius: 10,
          "&:hover": { backgroundColor: "transparent" },
          "& i": {
            display: "block",
            width: 19,
            height: 19,
            borderRadius: 6,
            backgroundColor: "#fff",
            backgroundPosition: "center",
            boxShadow: "inset 0 0 0 1.5px #BAB4AB",
            transition: "background-color .12s, box-shadow .12s",
          },
          "&:hover i": { boxShadow: `inset 0 0 0 1.5px ${tokens.ink}` },
          "&.Mui-checked i, &.MuiCheckbox-indeterminate i": { backgroundColor: tokens.earth, boxShadow: "none" },
          "&.Mui-checked i": { backgroundImage: drawn("M4.8 9.4l2.8 2.8 5.6-6") },
          "&.MuiCheckbox-indeterminate i": { backgroundImage: drawn("M5.2 9h7.6") },
          "&.Mui-disabled i": { opacity: 0.5 },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 18,
          boxShadow: "none",
          border: `1px solid ${tokens.line}`,
          backgroundImage: "none",
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { focusHighlight: { backgroundColor: tokens.earth } },
    },
    MuiPaper: {
      styleOverrides: { root: { backgroundImage: "none" } },
    },
    MuiMenu: { styleOverrides: { paper: menu } },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 11,
          margin: "1px 6px",
          padding: "7px 11px",
          fontWeight: 500,
          fontSize: 14.5,
          "&:hover": { backgroundColor: tokens.soft },
          "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: tokens.glow },
          [TOUCH]: { fontSize: 15.5 },
          [PHONE]: { minHeight: 52, padding: "8px 14px", borderRadius: 15, fontSize: 16.5 },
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
        // Nothing may scroll here: the drawer waits out of sight beside or under it.
        root: { overflow: "clip" },
        container: {
          position: "relative",
          justifyContent: "flex-end",
          alignItems: "stretch",
          overflow: "clip",
          // Above the keyboard of a phone or a tablet.
          top: "var(--seen-top, 0px)",
          height: "var(--seen-height, 100%)",
          [PHONE]: { alignItems: "flex-end" },
        },
        paper: {
          margin: 0,
          width: "calc(100% - 56px)",
          height: "100%",
          maxHeight: "100%",
          borderRadius: "26px 0 0 26px",
          // What is in it can be longer than the window: a line then shows where it goes on
          // (see DialogTitle and DialogActions). Browsers that cannot follow a scroll show none.
          timelineScope: "--window",
          "@keyframes rng-more-above": { from: { boxShadow: "0 1px 0 transparent" }, to: { boxShadow: `0 1px 0 ${tokens.line}` } },
          "@keyframes rng-more-below": { from: { boxShadow: `0 -1px 0 ${tokens.line}` }, to: { boxShadow: "0 -1px 0 transparent" } },
          boxShadow: "0 0 60px -10px rgba(44,40,36,.45)",
          transition: drawerIn,
          "[data-away] > &": { ...ASIDE, boxShadow: "none" },
          [PHONE]: {
            width: "100%",
            maxWidth: "100% !important",
            height: "auto",
            maxHeight: "calc(100% - 20px)",
            borderRadius: "26px 26px 0 0",
            paddingBottom: "env(safe-area-inset-bottom)",
            "[data-away] > &": BELOW,
            "&::before": grip,
          },
          [STILL]: { transition: "none !important" },
        },
        paperWidthXs: { maxWidth: 440 },
        paperWidthSm: { maxWidth: 560 },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        // As high as what is in it, so the buttons stand right under it and not far away at the lower edge.
        root: { flex: "0 1 auto", scrollTimeline: "--window block", [PHONE]: { paddingLeft: 14, paddingRight: 14 } },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          // In line with what is above them.
          padding: "8px 24px 20px",
          [FOLLOWS]: { animation: "rng-more-below 1ms linear both", animationTimeline: "--window", animationRange: "calc(100% - 16px) 100%", paddingTop: 12 },
          "& > .MuiButton-text:not(.MuiButton-textError)": { color: tokens.muted },
          [PHONE]: {
            padding: "10px 14px 14px",
            gap: 8,
            flexWrap: "wrap",
            "& > *": { marginLeft: "0 !important" },
            "& > .MuiButton-root": { flex: "1 1 auto", minHeight: 48, fontSize: 15.5 },
          },
        },
      },
    },
    MuiPopover: {
      defaultProps: { TransitionComponent: WindowTransition },
      styleOverrides: { root: { [PHONE]: { "& > .MuiBackdrop-root": { backgroundColor: SHADE } } }, paper: menu },
    },
    MuiBackdrop: { styleOverrides: { root: { "&:not(.MuiBackdrop-invisible)": { backgroundColor: SHADE } } } },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          ...heading,
          fontSize: 24,
          // Room for the close button; smaller on phones.
          padding: "22px 64px 14px 24px",
          [FOLLOWS]: { position: "relative", zIndex: 1, animation: "rng-more-above 1ms linear both", animationTimeline: "--window", animationRange: "0px 16px" },
          [PHONE]: { fontSize: 22, padding: "24px 56px 12px 14px", [MOUSE]: { cursor: "grab" } },
        },
      },
    },
    // A soft box without an outline; its name stands in it, at the top.
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 13,
          backgroundColor: tokens.soft,
          transition: "background-color .15s, box-shadow .15s",
          "& .MuiOutlinedInput-notchedOutline": { border: 0 },
          "&:hover:not(.Mui-focused, .Mui-disabled)": { "@media (hover: hover)": { backgroundColor: tokens.softOver } },
          // Small boxes speak as loudly as the lines around them. On phones 16: smaller ones make iPhones zoom in.
          "&.MuiInputBase-sizeSmall": { borderRadius: 11, [MOUSE]: { fontSize: 14.5 } },
          "&.Mui-focused": typedIn,
          "&.Mui-error": { backgroundColor: RED_LIGHT, boxShadow: `inset 0 0 0 1.5px ${RED}` },
          "&.Mui-disabled": { backgroundColor: tokens.pale },
          [labelled]: {
            "& > .MuiInputBase-input": { paddingTop: 22, paddingBottom: 7 },
            "&.MuiInputBase-sizeSmall > .MuiInputBase-input": { paddingTop: 18, paddingBottom: 5 },
            "&.MuiInputBase-multiline": { paddingTop: 23, paddingBottom: 8, "& > .MuiInputBase-input": { padding: 0 } },
            "&.MuiInputBase-multiline.MuiInputBase-sizeSmall": { paddingTop: 19, paddingBottom: 6 },
            // What stands beside the words stands on their line.
            "& .MuiInputAdornment-positionStart, & .MuiInputAdornment-positionEnd > .MuiTypography-root": { marginTop: 15 },
            "&.MuiInputBase-sizeSmall .MuiInputAdornment-positionStart, &.MuiInputBase-sizeSmall .MuiInputAdornment-positionEnd > .MuiTypography-root": { marginTop: 13 },
          },
        },
        multiline: { padding: "12.5px 14px" },
        input: { "&:not(.MuiInputBase-inputSizeSmall, .MuiInputBase-inputMultiline, .MuiAutocomplete-input)": { paddingTop: 12.5, paddingBottom: 12.5 } },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        outlined: {
          transform: "translate(14px, 14px) scale(1)",
          "&.Mui-focused:not(.Mui-error)": { color: tokens.muted },
          "&.MuiInputLabel-shrink": { transform: "translate(14px, 6px) scale(.8)" },
          "&.MuiInputLabel-sizeSmall": {
            transform: "translate(14px, 12px) scale(1)",
            [MOUSE]: { fontSize: 14.5 },
            "&.MuiInputLabel-shrink": { transform: "translate(14px, 4px) scale(.8)" },
          },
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
        root: {
          "& .MuiOutlinedInput-root:not(.MuiInputBase-sizeSmall)": { paddingTop: 4.5, paddingBottom: 4.5 },
          "& .MuiInputLabel-root + .MuiOutlinedInput-root": {
            paddingTop: 18,
            paddingBottom: 3,
            "& > .MuiAutocomplete-input": { paddingTop: 4, paddingBottom: 4 },
            "&.MuiInputBase-sizeSmall": { paddingTop: 15, paddingBottom: 2, "& > .MuiAutocomplete-input": { paddingTop: 3, paddingBottom: 3 } },
          },
        },
        popupIndicator: { color: tokens.muted },
        paper: { marginTop: 5, marginBottom: 5, borderRadius: 16, boxShadow: tokens.shadowLg },
        listbox: { padding: 6 },
        option: {
          minHeight: "36px !important",
          borderRadius: 10,
          fontSize: 14.5,
          fontWeight: 500,
          [TOUCH]: { minHeight: "44px !important", fontSize: 16 },
          "&.Mui-focused": { backgroundColor: `${tokens.soft} !important` },
          "&[aria-selected=true]": { backgroundColor: `${tokens.glow} !important` },
        },
        groupLabel: { top: -6, padding: "0 11px", lineHeight: "30px", fontSize: 13, fontWeight: 600, color: tokens.muted },
        groupUl: { "& .MuiAutocomplete-option": { paddingLeft: 11 } },
        noOptions: { fontSize: 14 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 600, borderRadius: 9 },
        clickable: { borderRadius: 11, [TOUCH]: { height: 38, fontSize: 14, "& .MuiChip-label": { paddingLeft: 13, paddingRight: 13 } } },
        outlined: { borderColor: "transparent", backgroundColor: tokens.soft },
        filled: { "&.MuiChip-colorDefault": { backgroundColor: tokens.soft } },
        deleteIcon: { color: tokens.faint, "&:hover": { color: tokens.inkSoft } },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { backgroundColor: tokens.earth, fontSize: 12.5, fontWeight: 500, borderRadius: 9, padding: "6px 10px" },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 15, fontWeight: 500 },
        action: { whiteSpace: "nowrap" },
        standardInfo: { color: tokens.ink, backgroundColor: tokens.soft, "& .MuiAlert-icon": { color: tokens.muted } },
        standardSuccess: { color: "#1F4A33", backgroundColor: GREEN_LIGHT, "& .MuiAlert-icon": { color: GREEN } },
        standardWarning: { color: "#564020", backgroundColor: tokens.glow, "& .MuiAlert-icon": { color: tokens.amber } },
        standardError: { color: "#7A332B", backgroundColor: RED_LIGHT, "& .MuiAlert-icon": { color: RED } },
      },
    },
    MuiSnackbar: {
      styleOverrides: {
        // Above the bar at the lower edge of a phone.
        anchorOriginBottomCenter: { bottom: 24, "@media (max-width:899.95px)": { bottom: "calc(80px + env(safe-area-inset-bottom))" } },
      },
    },
    MuiSnackbarContent: {
      styleOverrides: { root: { backgroundColor: tokens.earth, borderRadius: 16, fontWeight: 500, boxShadow: tokens.shadowLg } },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          "& .MuiTableCell-root": {
            fontWeight: 600,
            fontSize: 13,
            color: tokens.muted,
            backgroundColor: tokens.pale,
            borderBottomColor: tokens.line,
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: { root: { height: 3, borderRadius: 3 }, colorPrimary: { backgroundColor: tokens.softOver }, barColorPrimary: { backgroundColor: tokens.sand } },
    },
    MuiTableCell: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: tokens.line } },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 11 } },
    },
  },
});

export default defaultTheme;
