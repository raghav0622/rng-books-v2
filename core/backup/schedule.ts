export const AUTO_BACKUP_DAYS = 7;
export const AUTO_BACKUP_KEEP = 4;

/** Backup file names are dates, so newest last when sorted; the rest beyond `keep` go. */
export function backupsToDelete(names: string[], keep = AUTO_BACKUP_KEEP): string[] {
  const sorted = names.filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort();
  return sorted.slice(0, Math.max(0, sorted.length - keep));
}

/** True when this device has not backed the company up in the last week. */
export function backupDue(last: string | null, now = Date.now(), days = AUTO_BACKUP_DAYS): boolean {
  const at = last ? Number(last) : NaN;
  return !Number.isFinite(at) || now - at >= days * 24 * 60 * 60 * 1000;
}
