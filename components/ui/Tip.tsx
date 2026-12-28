import { cloneElement, type ReactElement } from "react";

/**
 * A word on what a button does, shown when it is pointed at, held down or
 * reached with the keyboard. <Tips /> shows them all, so each costs nothing.
 */
export function Tip({ title, children }: { title: string; children: ReactElement }) {
  if (!title) return children;
  return cloneElement(children, { "data-tip": title, "aria-label": children.props["aria-label"] ?? title });
}
