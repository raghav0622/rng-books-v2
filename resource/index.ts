"use client";

import { collection, doc, QueryDocumentSnapshot } from "firebase/firestore";
import { useFirestore } from "reactfire";
import { z } from "zod";

export type Resource<Schema extends z.ZodType<any, any>> = {
  name: string;
  schema: Schema;
};
export class APIError extends Error {
  constructor(message: string, path?: string) {
    super(message);
    this.name = path ?? "";
  }
}

export type createResourceProp<Schema extends z.ZodType<any, any>> = Omit<
  Resource<Schema>,
  "fn"
>;

export function useCreateResource<Schema extends z.ZodType<any, any>>({
  name,
  schema,
}: createResourceProp<Schema>) {
  const firestore = useFirestore();

  if (!firestore) {
    throw new Error("Initialize firestore properly.");
  }

  const converter = {
    toFirestore: (data: z.infer<Schema>) => data,
    fromFirestore: (snap: QueryDocumentSnapshot<z.infer<Schema>>) =>
      snap.data(),
  };

  const baseref = collection(firestore, name);
  const ref = collection(firestore, name).withConverter(converter);

  const getRefByID = (id: string) => doc(baseref, id);

  return {
    name,
    schema,
    converter,
    baseref,
    ref,
    getRefByID,
    firestore,
  };
}
