"use client";

import { DocumentReference, updateDoc } from "firebase/firestore";

export type UseModalForm = {
  open: () => void;
  content: React.ReactNode;
};

export async function updateDocId(ref: DocumentReference<any>) {
  const id = ref.id;

  await updateDoc(ref, { id });
}
