import { APIError } from "@/rng-resource";

/** Told when a change that was already on screen could not be saved. */
export const SAVE_FAILED = "rng:save-failed";

export function reportSaveFailed(error: unknown) {
  if (typeof window === "undefined") return;
  const message = error instanceof APIError ? error.message : "Check the connection and try again.";
  window.dispatchEvent(new CustomEvent<string>(SAVE_FAILED, { detail: message }));
}

/**
 * Runs saves one after another. `add` settles as soon as the change is on
 * screen (the job calls `shown`); the sending goes on behind it, and the next
 * change waits for it, so changes never overtake each other.
 */
export class SaveQueue {
  private last: Promise<boolean> = Promise.resolve(true);
  /** Changes not yet sent. */
  pending = 0;

  constructor(private onFailed: (error: unknown) => void) {}

  add(job: (shown: () => void) => Promise<void>): Promise<void> {
    this.pending += 1;
    return new Promise<void>((resolve, reject) => {
      this.last = this.last.then(async () => {
        let shown = false;
        try {
          await job(() => {
            shown = true;
            resolve();
          });
          resolve();
          return true;
        } catch (error) {
          // Not on screen yet: the form that asked shows the reason itself.
          if (shown) this.onFailed(error);
          else reject(error);
          return false;
        } finally {
          this.pending -= 1;
        }
      });
    });
  }

  /** Whether the latest change was saved, once that is known. */
  whenSaved(): Promise<boolean> {
    return this.last;
  }
}
