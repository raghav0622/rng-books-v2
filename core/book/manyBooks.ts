/** One name per line (a tab, from an Excel row, also splits; commas stay in the name): what will be created and what is left out. */
export function parseBookNames(text: string, existing: string[]) {
  const taken = new Set(existing.map((name) => name.trim().toLowerCase()));
  const seen = new Set<string>();
  const names: string[] = [];
  const skipped: { name: string; why: "exists" | "twice" }[] = [];
  text
    .split(/[\n\t]+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .forEach((name) => {
      const key = name.toLowerCase();
      if (taken.has(key)) skipped.push({ name, why: "exists" });
      else if (seen.has(key)) skipped.push({ name, why: "twice" });
      else {
        seen.add(key);
        names.push(name);
      }
    });
  return { names, skipped };
}
