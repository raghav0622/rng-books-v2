import { tokens } from "../theme/tokens";
import { WINDOW_TIME } from "../theme/windowTransition";

const ring = (width: number, color: string) => `0 0 0 ${width}px ${color}`;
const CARD: Keyframe[] = [
  { boxShadow: ring(0, tokens.sandOver), transform: "none" },
  { boxShadow: ring(3, tokens.sandOver), transform: "scale(1.03)", offset: 0.25 },
  { boxShadow: ring(3, tokens.sandOver), transform: "none", offset: 0.6 },
  { boxShadow: ring(0, tokens.sandOver), transform: "none" },
];
/** A line of a table has no room around it for a ring: its ground lights up. */
const LINE: Keyframe[] = [{ backgroundColor: tokens.sand }, { backgroundColor: tokens.sand, offset: 0.55 }, {}];

/** A card, or a line of a table, lights up for a moment. */
export function flash(shown: Element | null | undefined) {
  if (!shown || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const line = shown.classList.contains("line");
  shown.animate(line ? LINE : CARD, { duration: line ? 1500 : 1100, easing: "ease-out" });
}

/** So do these books once the drawer is out of the way: there their new balance stands. */
export function flashBooks(ids: string[]) {
  window.setTimeout(() => ids.forEach((id) => document.querySelectorAll(`[data-book="${CSS.escape(id)}"]`).forEach(flash)), WINDOW_TIME.exit);
}
