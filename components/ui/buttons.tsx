import theme from "@/core/theme/theme";
import type * as Mui from "@mui/material";
import { alpha } from "@mui/material/styles";
import { type ElementType, forwardRef } from "react";
import { useClass, withSx } from "./style";

type Any = Record<string, any>;
const { palette, typography, transitions } = theme;
const themed = (name: string, slot: string) => (theme.components as Any)[name]?.styleOverrides?.[slot];
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

/** No outline is set here: the ring for a key press comes from the theme's `:focus-visible`. */
const plain = () => [
  {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    boxSizing: "border-box",
    WebkitTapHighlightColor: "transparent",
    backgroundColor: "transparent",
    border: 0,
    margin: 0,
    borderRadius: 0,
    padding: 0,
    cursor: "pointer",
    userSelect: "none",
    verticalAlign: "middle",
    MozAppearance: "none",
    WebkitAppearance: "none",
    textDecoration: "none",
    color: "inherit",
    "&::-moz-focus-inner": { borderStyle: "none" },
    "&.Mui-disabled": { pointerEvents: "none", cursor: "default" },
    "@media print": { colorAdjust: "exact" },
  } as const,
  themed("MuiButtonBase", "root"),
];

/** A press area without a look of its own: a button, or the link given as `component`. */
export const ButtonBase = forwardRef<unknown, Any>(function ButtonBase({ component: Tag = "button" as ElementType, className, sx, disabled, type, ...props }, ref) {
  const own = useClass("press", [sx], () => [...plain(), withSx(null, sx)]);
  const name = (disabled ? "MuiButtonBase-root Mui-disabled " : "MuiButtonBase-root ") + own;
  const button = Tag === "button" ? { type: type ?? "button", disabled } : disabled ? { type, "aria-disabled": true, tabIndex: -1 } : type ? { type } : null;
  return <Tag ref={ref} className={className ? `${name} ${className}` : name} {...button} {...props} />;
}) as unknown as typeof Mui.ButtonBase;

const hover = (color: string) => ({
  "&:hover": { backgroundColor: alpha(color, palette.action.hoverOpacity), "@media (hover: none)": { backgroundColor: "transparent" } },
});

export const IconButton = forwardRef<unknown, Any>(function IconButton(
  { component: Tag = "button" as ElementType, className, sx, disabled, type, color = "default", size = "medium", edge = false, ...props },
  ref
) {
  const own = useClass("icon-button", [color, size, edge, sx], () => {
    const main = (palette as Any)[color]?.main;
    const aside = size === "small" ? -3 : -12;
    return [
      ...plain(),
      {
        textAlign: "center",
        flex: "0 0 auto",
        fontSize: typography.pxToRem(24),
        padding: 8,
        borderRadius: "50%",
        overflow: "visible",
        color: palette.action.active,
        transition: transitions.create("background-color", { duration: transitions.duration.shortest }),
        ...hover(palette.action.active),
        ...(edge === "start" && { marginLeft: aside }),
        ...(edge === "end" && { marginRight: aside }),
      },
      color === "inherit" ? { color: "inherit" } : main && { color: main, ...hover(main) },
      size === "small" && { padding: 5, fontSize: typography.pxToRem(18) },
      size === "large" && { padding: 12, fontSize: typography.pxToRem(28) },
      { "&.Mui-disabled": { backgroundColor: "transparent", color: palette.action.disabled } },
      themed("MuiIconButton", "root"),
      themed("MuiIconButton", `size${capital(size)}`),
      withSx(null, sx),
    ];
  });
  const name =
    `MuiButtonBase-root MuiIconButton-root MuiIconButton-size${capital(size)} ` +
    (color === "default" ? "" : `MuiIconButton-color${capital(color)} `) +
    (edge ? `MuiIconButton-edge${capital(edge)} ` : "") +
    (disabled ? "Mui-disabled " : "") +
    own;
  const button = Tag === "button" ? { type: type ?? "button", disabled } : null;
  return <Tag ref={ref} className={className ? `${name} ${className}` : name} {...button} {...props} />;
}) as unknown as typeof Mui.IconButton;
