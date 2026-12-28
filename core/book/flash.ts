import { tokens } from "../theme/tokens";
import { WINDOW_TIME } from "../theme/windowTransition";

/** The cards of these books light up for a moment once the drawer is out of the way: there their new balance stands. */
export function flashBooks(ids: string[]) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ring = (width: number, color: string) => `0 0 0 ${width}px ${color}`;
  window.setTimeout(() => {
    for (const id of ids) {
      document.querySelectorAll<HTMLElement>(`[data-book="${CSS.escape(id)}"]`).forEach((card) =>
        card.animate(
          [
            { boxShadow: ring(0, tokens.sandOver), transform: "none" },
            { boxShadow: ring(3, tokens.sandOver), transform: "scale(1.03)", offset: 0.25 },
            { boxShadow: ring(3, tokens.sandOver), transform: "none", offset: 0.6 },
            { boxShadow: ring(0, tokens.sandOver), transform: "none" },
          ],
          { duration: 1100, easing: "ease-out" }
        )
      );
    }
  }, WINDOW_TIME.exit);
}
