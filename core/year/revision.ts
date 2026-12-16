import { APIError } from "@/rng-resource";

/** Treat missing revision as 0. Abort when the server has moved ahead of this draft. */
export function assertRevision(
  localRevision: number,
  remoteRevision: number | undefined | null
): void {
  const remote = remoteRevision ?? 0;
  const local = localRevision ?? 0;
  if (remote > local) {
    throw new APIError(
      "This year was updated in another window. Reload and try again."
    );
  }
}

export function readRevision(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}