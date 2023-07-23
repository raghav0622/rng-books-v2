"use client";

import { DocumentReference, updateDoc } from "firebase/firestore";
import { Group } from "../group";
import { WatchBookOrGroup } from "./_schema";

export async function updateDocId(ref: DocumentReference<any>) {
  const id = ref.id;

  await updateDoc(ref, { id });
}

export const watchToBooks = (
  payload: WatchBookOrGroup[],
  getGroupData: (id: string) => Group
) => {
  const result = [] as WatchBookOrGroup[];

  payload.forEach((w) => {
    if (w.recordType === "group" && !!!w.pirmary) {
      const groupWatch = getGroupData(w.id).watch;

      groupWatch.forEach((b) => {
        if (b.recordType === "group") {
          const newGroupData = getGroupData(b.id).watch;

          const yolo = watchToBooks(newGroupData, getGroupData);

          result.push(...yolo);
        } else {
          result.push(b);
        }
      });
    } else {
      result.push(w);
    }
  });
  return result;
};
