/**
 * After a dialog opens: put the cursor in its first box, unless something in
 * it is already being typed into (a form that chose its own box keeps it).
 */
const FIELD =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly]), [role="combobox"]:not([aria-disabled="true"])';

export function focusFirstField(root: HTMLElement | null | undefined) {
  if (!root) return;
  const active = document.activeElement as HTMLElement | null;
  if (active && root.contains(active) && active.matches("input, textarea, [contenteditable='true'], [role='combobox']")) {
    return;
  }
  const field = Array.from(root.querySelectorAll<HTMLElement>(FIELD)).find(
    (element) => element.offsetParent !== null
  );
  field?.focus({ preventScroll: false });
}
