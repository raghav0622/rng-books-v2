"use client";

import { DocumentReference, updateDoc } from "firebase/firestore";

export async function updateDocId(ref: DocumentReference<any>) {
  const id = ref.id;

  await updateDoc(ref, { id });
}
