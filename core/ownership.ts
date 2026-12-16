import { APIError } from "@/rng-resource";

/** Document is readable/writable only when it has a userId matching the signed-in user. */
export function docOwnedByUser(
  docUserId: string | undefined | null,
  userId: string
): boolean {
  return typeof docUserId === "string" && docUserId.length > 0 && docUserId === userId;
}

export function assertDocOwnedByUser(
  docUserId: string | undefined | null,
  userId: string,
  message = "You do not have access to this data."
): void {
  if (!docOwnedByUser(docUserId, userId)) {
    throw new APIError(message);
  }
}

export { assertRevision, readRevision } from "./year/revision";