import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backPresses } from "@/core/theme/backPress";

const escape = { key: "Escape", isTrusted: true };

describe("the phone's Back button, which the browser takes the Escape key for too", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("closes one window with one press, though the browser tells all of them", () => {
    const back = backPresses();
    expect(back.isBack()).toBe(true);
    expect(back.isBack()).toBe(false);
    vi.advanceTimersByTime(400);
    expect(back.isBack()).toBe(true);
  });

  it("leaves the Escape key to the window it was pressed in", () => {
    const back = backPresses();
    back.keyDown(escape);
    expect(back.isBack()).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(back.isBack()).toBe(true);
  });

  it("knows the key also when a slow page comes to it late", () => {
    const back = backPresses();
    back.keyDown(escape);
    // Everything of one press is done before any timer: a timer has not run, however long it took.
    vi.setSystemTime(Date.now() + 5000);
    expect(back.isBack()).toBe(false);
  });

  it("does not mind other keys, nor the Escape it makes itself", () => {
    const back = backPresses();
    back.keyDown({ key: "a", isTrusted: true });
    back.keyDown({ key: "Escape", isTrusted: false });
    expect(back.isBack()).toBe(true);
  });
});
