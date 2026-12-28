import theme from "@/core/theme/theme";
import type * as Mui from "@mui/material";
import { Children, cloneElement, type ElementType, forwardRef, type ReactElement, type ReactNode } from "react";
import { useClass, split, withSx } from "./style";

type Any = Record<string, any>;
const { breakpoints, spacing: space, typography } = theme;

export const Box = forwardRef<unknown, Any>(function Box({ component: Tag = "div" as ElementType, className, sx, ...props }, ref) {
  const { rest, system } = split(props);
  const own = useClass("box", [system, sx], () => [withSx(system, sx)]);
  return <Tag ref={ref} className={className ? `MuiBox-root ${className} ${own}` : `MuiBox-root ${own}`} {...rest} />;
}) as unknown as typeof Mui.Box;

const SIDE: Record<string, string> = { row: "marginLeft", "row-reverse": "marginRight", column: "marginTop", "column-reverse": "marginBottom" };

/** Direction and spacing, each one value or one for every width. */
function stackStyles(direction: any, spacing: any) {
  const wide = (value: any) => typeof value === "object" && value !== null;
  const gaps = (value: any, along: string) => ({
    "& > :not(style):not(style)": { margin: 0 },
    "& > :not(style) ~ :not(style)": { [SIDE[along]]: space(value) },
  });
  const styles: Any = { display: "flex", flexDirection: wide(direction) ? "column" : direction };
  if (!wide(direction) && !wide(spacing)) return spacing ? { ...styles, ...gaps(spacing, direction) } : styles;

  let along = wide(direction) ? "column" : direction;
  let apart = wide(spacing) ? undefined : spacing;
  for (const at of breakpoints.keys) {
    const turns = wide(direction) && direction[at] != null;
    const widens = wide(spacing) && spacing[at] != null;
    if (turns) along = direction[at];
    if (widens) apart = spacing[at];
    if (!turns && !widens) continue;
    styles[breakpoints.up(at)] = { ...(turns ? { flexDirection: along } : null), ...(apart ? gaps(apart, along) : null) };
  }
  return styles;
}

function between(children: ReactNode, divider: ReactElement) {
  const list = Children.toArray(children).filter(Boolean);
  return list.flatMap((child, index) => (index ? [cloneElement(divider, { key: `separator-${index - 1}` }), child] : [child]));
}

export const Stack = forwardRef<unknown, Any>(function Stack(
  { component: Tag = "div" as ElementType, className, sx, direction = "column", spacing = 0, divider, children, ...props },
  ref
) {
  const { rest, system } = split(props);
  const own = useClass("stack", [direction, spacing, system, sx], () => [stackStyles(direction, spacing), withSx(system, sx)]);
  return (
    <Tag ref={ref} className={className ? `MuiStack-root ${className} ${own}` : `MuiStack-root ${own}`} {...rest}>
      {divider ? between(children, divider) : children}
    </Tag>
  );
}) as unknown as typeof Mui.Stack;

const TAGS: Record<string, ElementType> = { h1: "h1", h2: "h2", h3: "h3", h4: "h4", h5: "h5", h6: "h6", subtitle1: "h6", subtitle2: "h6", body1: "p", body2: "p", inherit: "p" };
const COLORS: Record<string, string> = { primary: "primary.main", textPrimary: "text.primary", secondary: "secondary.main", textSecondary: "text.secondary", error: "error.main" };

export const Typography = forwardRef<unknown, Any>(function Typography(
  { component, className, sx, variant = "body1", align = "inherit", noWrap, gutterBottom, paragraph, ...props },
  ref
) {
  const { rest, system } = split(props);
  if (system?.color) system.color = COLORS[system.color as string] ?? system.color;
  const own = useClass("text", [variant, align, noWrap, gutterBottom, paragraph, system, sx], () => [
    { margin: 0 },
    variant === "inherit" ? { font: "inherit" } : (typography as Any)[variant],
    align !== "inherit" && { textAlign: align },
    noWrap && { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
    gutterBottom && { marginBottom: "0.35em" },
    paragraph && { marginBottom: 16 },
    withSx(system, sx),
  ]);
  const Tag: ElementType = component ?? (paragraph ? "p" : TAGS[variant]) ?? "span";
  const name = `MuiTypography-root MuiTypography-${variant} ${own}`;
  return <Tag ref={ref} className={className ? `${name} ${className}` : name} {...rest} />;
}) as unknown as typeof Mui.Typography;
