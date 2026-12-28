"use client";

import { deleteObject, getDownloadURL, getMetadata, getStorage, listAll, ref, uploadString } from "firebase/storage";
import { useCallback } from "react";
import { useFirebaseApp } from "@/core/firebase";
import { useCurrentUserStrict } from "../auth";
import { useBooksMark, useCompanyBackup } from "./_api";
import { backupDue, backupsToDelete } from "./schedule";

export { AUTO_BACKUP_KEEP } from "./schedule";

const markKey = (companyId: string) => `rng-books:auto-backup-mark:${companyId}`;
const lastKey = (companyId: string) => `rng-books:auto-backup:${companyId}`;

export type CloudBackup = { name: string; savedAt: Date; url: string };

export function useAutoBackup() {
  const app = useFirebaseApp();
  const user = useCurrentUserStrict();
  const backup = useCompanyBackup();
  const booksMark = useBooksMark();

  const folder = useCallback(
    (companyId: string) => ref(getStorage(app), `backups/${user.id}/${companyId}`),
    [app, user.id]
  );

  /** Saved copies, newest first. */
  const list = useCallback(
    async (companyId: string): Promise<CloudBackup[]> => {
      const found = await listAll(folder(companyId));
      const copies = await Promise.all(
        found.items.map(async (item) => {
          const [url, meta] = await Promise.all([getDownloadURL(item), getMetadata(item)]);
          return { name: item.name, url, savedAt: new Date(meta.updated) };
        })
      );
      return copies.sort((a, b) => b.name.localeCompare(a.name));
    },
    [folder]
  );

  const read = useCallback(async (copy: CloudBackup) => {
    const answer = await fetch(copy.url);
    if (!answer.ok) throw new Error("This backup could not be read.");
    return answer.text();
  }, []);

  /**
   * Reads the whole company and saves it as backups/{uid}/{company}/{date}.json,
   * once a week per device. Only Storage is written; the books are not touched.
   */
  const runIfDue = useCallback(
    async (companyId: string, force = false): Promise<"saved" | "not-due"> => {
      if (!force && !backupDue(localStorage.getItem(lastKey(companyId)))) return "not-due";
      // Same books as in the last copy: nothing to read or save again.
      const mark = await booksMark(companyId);
      if (!force && mark && localStorage.getItem(markKey(companyId)) === mark && (await listAll(folder(companyId))).items.length) {
        localStorage.setItem(lastKey(companyId), String(Date.now()));
        return "not-due";
      }
      const { text } = await backup(companyId);
      const today = new Date().toISOString().slice(0, 10);
      await uploadString(ref(folder(companyId), `${today}.json`), text, "raw", { contentType: "application/json" });
      localStorage.setItem(lastKey(companyId), String(Date.now()));
      if (mark) localStorage.setItem(markKey(companyId), mark);
      const found = await listAll(folder(companyId));
      await Promise.all(
        backupsToDelete(found.items.map((item) => item.name)).map((name) =>
          deleteObject(ref(folder(companyId), name)).catch(() => undefined)
        )
      );
      return "saved";
    },
    [backup, booksMark, folder]
  );

  return { runIfDue, list, read };
}
