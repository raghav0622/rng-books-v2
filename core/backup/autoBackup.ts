"use client";

import { deleteObject, getDownloadURL, getStorage, listAll, ref, uploadString } from "firebase/storage";
import { useCallback } from "react";
import { useFirebaseApp } from "reactfire";
import { useCurrentUserStrict } from "../auth";
import { useCompanyBackup } from "./_api";
import { backupDue, backupsToDelete } from "./schedule";

export { AUTO_BACKUP_KEEP } from "./schedule";

const lastKey = (companyId: string) => `rng-books:auto-backup:${companyId}`;

export type CloudBackup = { name: string; url: () => Promise<string> };

export function useAutoBackup() {
  const app = useFirebaseApp();
  const user = useCurrentUserStrict();
  const backup = useCompanyBackup();

  const folder = useCallback(
    (companyId: string) => ref(getStorage(app), `backups/${user.id}/${companyId}`),
    [app, user.id]
  );

  /** Saved copies, newest first. */
  const list = useCallback(
    async (companyId: string): Promise<CloudBackup[]> => {
      const found = await listAll(folder(companyId));
      return found.items
        .map((item) => ({ name: item.name, url: () => getDownloadURL(item) }))
        .sort((a, b) => b.name.localeCompare(a.name));
    },
    [folder]
  );

  /**
   * Reads the whole company and saves it as backups/{uid}/{company}/{date}.json,
   * once a week per device. Only Storage is written; the books are not touched.
   */
  const runIfDue = useCallback(
    async (companyId: string, force = false): Promise<"saved" | "not-due"> => {
      if (!force && !backupDue(localStorage.getItem(lastKey(companyId)))) return "not-due";
      const { text } = await backup(companyId);
      const today = new Date().toISOString().slice(0, 10);
      await uploadString(ref(folder(companyId), `${today}.json`), text, "raw", { contentType: "application/json" });
      localStorage.setItem(lastKey(companyId), String(Date.now()));
      const found = await listAll(folder(companyId));
      await Promise.all(
        backupsToDelete(found.items.map((item) => item.name)).map((name) =>
          deleteObject(ref(folder(companyId), name)).catch(() => undefined)
        )
      );
      return "saved";
    },
    [backup, folder]
  );

  return { runIfDue, list };
}
