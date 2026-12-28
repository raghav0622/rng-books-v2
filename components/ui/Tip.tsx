import { Children, cloneElement, type ReactElement } from "react";

/**
 * A word on what a button does, shown when it is pointed at, held down or
 * reached with the keyboard. <Tips /> shows them all, so each costs nothing.
 */
export function Tip({ title, children }: { title: string; children: ReactElement }) {
  if (!title) return children;
  // A button with words on it is called by them; one with only an icon by its tip.
  const named = Children.toArray(children.props.children).some((child) => typeof child === "string");
  return cloneElement(children, { "data-tip": title, ...(named ? null : { "aria-label": children.props["aria-label"] ?? title }) });
}
