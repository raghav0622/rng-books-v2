import { afterEach, expect, it, vi } from "vitest";
import { deviceDb } from "@/core/device/deviceDb";

afterEach(() => vi.unstubAllGlobals());

it("asks the browser once not to clear this store to make room", () => {
  const persist = vi.fn(async () => true);
  vi.stubGlobal("navigator", { storage: { persist } });
  deviceDb.keep();
  deviceDb.keep();
  expect(persist).toHaveBeenCalledTimes(1);
});
