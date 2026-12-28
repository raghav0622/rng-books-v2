import theme from "@/core/theme/theme";
import type { SvgIconProps } from "@mui/material";
import { forwardRef, memo, type ReactNode } from "react";
import { useClass, withSx } from "./style";

const { palette, transitions, typography } = theme;
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const SIZES: Record<string, string> = { inherit: "inherit", small: typography.pxToRem(20), medium: typography.pxToRem(24), large: typography.pxToRem(35) };

/**
 * What every icon of @mui/icons-material is made with: next.config.js puts this
 * file in the place of "@mui/material/utils". Same look, a fraction of the work.
 */
export function createSvgIcon(path: ReactNode, _name: string) {
  const Icon = forwardRef<SVGSVGElement, SvgIconProps & { component?: unknown }>(function Icon(
    { className, sx, color = "inherit", fontSize = "medium", htmlColor, titleAccess, inheritViewBox: _own, component: _as, classes: _classes, ...props },
    ref
  ) {
    const own = useClass("icon", [color, fontSize, sx], () => [
      {
        userSelect: "none",
        width: "1em",
        height: "1em",
        display: "inline-block",
        fill: "currentColor",
        flexShrink: 0,
        transition: transitions.create("fill", { duration: transitions.duration.shorter }),
        fontSize: SIZES[fontSize],
        color:
          color === "action" ? palette.action.active
          : color === "disabled" ? palette.action.disabled
          : color === "inherit" ? undefined
          : (palette as unknown as Record<string, { main: string }>)[color]?.main,
      } as const,
      withSx(null, sx),
    ]);
    const name = `MuiSvgIcon-root ${color === "inherit" ? "" : `MuiSvgIcon-color${capital(color)} `}MuiSvgIcon-fontSize${capital(fontSize)} ${own}`;
    return (
      <svg
        ref={ref}
        className={className ? `${name} ${className}` : name}
        focusable="false"
        color={htmlColor}
        aria-hidden={titleAccess ? undefined : true}
        role={titleAccess ? "img" : undefined}
        viewBox="0 0 24 24"
        {...props}
      >
        {path}
        {titleAccess ? <title>{titleAccess}</title> : null}
      </svg>
    );
  });
  return Object.assign(memo(Icon), { muiName: "SvgIcon" });
}
