const SAYS = "(hover: hover) and (pointer: fine)";
const KEY = "rng-books:mouse";

/** One moved here, now or the last time; null as long as nobody asked. */
let moved: boolean | null = null;
const told = new Set<() => void>();

function look(event: Event) {
  if ((event as PointerEvent).pointerType !== "mouse") return;
  window.removeEventListener("pointermove", look);
  moved = true;
  try {
    localStorage.setItem(KEY, "1");
  } catch {}
  told.forEach((tell) => tell());
}

/** Not seen yet: the first move of one is waited for. */
function hasMoved() {
  if (moved === null) {
    try {
      moved = localStorage.getItem(KEY) === "1";
    } catch {
      moved = false;
    }
    if (!moved) window.addEventListener("pointermove", look, { passive: true });
  }
  return moved;
}

/**
 * Whether the device has a mouse, and so a keyboard. A laptop that folds into a
 * tablet may tell the browser that there is only a finger, with both in use:
 * then the mouse itself is believed as soon as it moves.
 */
export const mouse = {
  seen: () => hasMoved() || window.matchMedia(SAYS).matches,
  subscribe(listener: () => void) {
    const says = window.matchMedia(SAYS);
    hasMoved();
    told.add(listener);
    says.addEventListener("change", listener);
    return () => {
      told.delete(listener);
      says.removeEventListener("change", listener);
    };
  },
};
