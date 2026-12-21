import { describe, expect, it } from "vitest";
import { backupDue, backupsToDelete } from "@/core/backup/schedule";

describe("weekly backup", () => {
  it("is due after seven days or when never made", () => {
    const now = Date.UTC(2026, 0, 10);
    expect(backupDue(null, now)).toBe(true);
    expect(backupDue("junk", now)).toBe(true);
    expect(backupDue(String(now - 6 * 86400000), now)).toBe(false);
    expect(backupDue(String(now - 7 * 86400000), now)).toBe(true);
  });

  it("keeps the newest four", () => {
    expect(
      backupsToDelete(["2026-01-29.json", "2026-01-01.json", "2026-01-08.json", "2026-01-22.json", "2026-01-15.json", "notes.txt"])
    ).toEqual(["2026-01-01.json"]);
    expect(backupsToDelete(["2026-01-01.json"])).toEqual([]);
  });
});
