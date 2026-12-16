/** "shift + n" / "SHIFT+P" / "ctrl+q" -> "Shift + N" / "Shift + P" / "Ctrl + Q" */
export function formatShortcut(shortcut: unknown): string {
  return String(shortcut ?? "")
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (lower === "ctrl" || lower === "control") return "Ctrl";
      if (lower === "shift") return "Shift";
      if (lower === "alt") return "Alt";
      if (lower === "meta" || lower === "cmd") return "Cmd";
      return part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    })
    .join(" + ");
}
