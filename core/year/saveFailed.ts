import { APIError } from "@/rng-resource";

/** Told when a change that was already on screen could not be saved. */
export const SAVE_FAILED = "rng:save-failed";

/** Shows this sentence at the foot of the screen, until it is closed. */
export function tellUser(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(SAVE_FAILED, { detail: message }));
}

export function reportSaveFailed(error: unknown, more = "") {
  const why = error instanceof APIError ? error.message : more ? "" : "Check the connection and try again.";
  tellUser(["Last change was not saved and is taken back.", why, more].filter(Boolean).join(" "));
}
