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
    if (w.recordType === "book") {
      result.push(w);
    } else {
      if (w.recordType === "group" && w.summarize) {
        console.log(w, "hello");
        result.push(w);
      } else {
        const groupWatch = getGroupData(w.id).watch;

        const yolo = watchToBooks(groupWatch, getGroupData);
        result.push(...yolo);
      }
    }
  });
  return result;
};

export const watchToBooksForce = (
  payload: WatchBookOrGroup[],
  getGroupData: (id: string) => Group
) => {
  const result = [] as WatchBookOrGroup[];

  payload.forEach((w) => {
    if (w.recordType === "book") {
      result.push(w);
    } else {
      const groupWatch = getGroupData(w.id).watch;

      const yolo = watchToBooks(groupWatch, getGroupData);
      result.push(...yolo);
    }
  });
  return result;
};
