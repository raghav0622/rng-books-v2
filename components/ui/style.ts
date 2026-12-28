import { cache } from "@/core/theme/cache";
import theme from "@/core/theme/theme";
import { css } from "@emotion/react";
import type { SxProps, Theme } from "@mui/material/styles";
import { useInsertionEffect } from "react";

/**
 * MUI works the styles of every element out again at each drawing, although a
 * list repeats the same few hundreds of times. The blocks in this folder look
 * the same and take the same `sx`, but work each distinct style out once.
 */

type Styles = Parameters<typeof css>[0];
type Sx = SxProps<Theme>;
type Props = Record<string, unknown>;

const classes = new Map<string, string>();
const waiting: ReturnType<typeof css>[] = [];
/** Options that are styles, such as `mt` or `alignItems`; all others go to the element. */
const STYLE_PROPS = theme.unstable_sxConfig as Record<string, unknown>;

let fixed = true;

/** Two styles have the same text only if they are the same. */
function write(value: unknown): string {
  if (typeof value === "string") return "'" + value + "\u0001";
  if (typeof value === "function") {
    fixed = false;
    return "";
  }
  if (typeof value !== "object" || value === null) return String(value);
  let text = "";
  if (Array.isArray(value)) {
    for (const item of value) text += write(item) + ",";
    return "[" + text + "]";
  }
  for (const name in value) text += name + ":" + write((value as Props)[name]) + ",";
  return "{" + text + "}";
}

/**
 * Puts the new styles in the page. All at once, when the elements go in: for
 * every rule that comes the browser looks at each element on the screen again.
 */
export function putStyles() {
  for (const styles of waiting.splice(0)) {
    if (cache.inserted[styles.name] === undefined) cache.insert(`.${cache.key}-${styles.name}`, styles, cache.sheet, true);
  }
}

/** The class with these styles. `parts` must name all that `make` uses. */
export function useClass(kind: string, parts: unknown[], make: () => Styles[]) {
  const name = classFor(kind, parts, make);
  useInsertionEffect(putStyles, [name]);
  return name;
}

function classFor(kind: string, parts: unknown[], make: () => Styles[]) {
  fixed = true;
  const key = kind + write(parts);
  // What a function gives can change, so such a style is worked out each time.
  const known = fixed ? classes.get(key) : undefined;
  if (known) return known;

  const styles = css(...make());
  const name = `${cache.key}-${styles.name}`;
  if (cache.inserted[styles.name] === undefined) {
    cache.registered[name] = styles.styles;
    waiting.push(styles);
  }
  if (fixed) classes.set(key, name);
  return name;
}

/** `sx` and the options that stand for styles, `sx` last. */
export const withSx = (system: Props | null, sx: Sx | undefined): Styles =>
  theme.unstable_sx(
    !system ? sx ?? {}
    : Array.isArray(sx) ? [system, ...sx]
    : typeof sx === "function" ? [system, sx]
    : ({ ...system, ...sx } as Sx)
  ) as Styles;

/** Parts the options that stand for styles from what goes to the element. */
export function split(props: object) {
  const rest: Props = {};
  let system: Props | null = null;
  for (const name in props) {
    if (STYLE_PROPS[name]) (system ??= {})[name] = (props as Props)[name];
    else rest[name] = (props as Props)[name];
  }
  return { rest, system };
}
