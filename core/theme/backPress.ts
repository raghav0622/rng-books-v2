/** Milliseconds in which the windows are told of one and the same press. */
const ONE_PRESS = 100;
/** The browser may take the key for Back only once it is let go. */
const KEY_TIME = 500;

/**
 * Chrome asks the windows to close on the phone's Back button, and in the same
 * way on the Escape key. The key is already known to the window it was pressed
 * in: taken for Back too, it would close the one below along with it.
 */
export function backPresses() {
  let last = -Infinity;
  let key: ReturnType<typeof setTimeout> | null = null;
  return {
    /** Of every key, before anything is done on it. */
    keyDown({ key: name, isTrusted }: { key: string; isTrusted: boolean }) {
      if (name !== "Escape" || !isTrusted) return;
      if (key !== null) clearTimeout(key);
      key = setTimeout(() => (key = null), KEY_TIME);
    },
    /** Whether a window that is asked to close was asked by Back, and is the first that this press asks. */
    isBack() {
      if (key !== null) return false;
      const now = Date.now();
      if (now - last < ONE_PRESS) return false;
      last = now;
      return true;
    },
  };
}
