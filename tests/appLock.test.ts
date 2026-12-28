import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MINUTE = 60_000;
const KEY_ID = Uint8Array.from([7, 0, 255, 9]);

/** Stands in for the phone's own lock: remembers what it was asked. */
function fakeDevice() {
  const device = {
    asked: [] as any[],
    says: "yes" as "yes" | "no" | "no check",
    /** Set to hold the answer back, as while a finger is awaited. */
    wait: Promise.resolve() as Promise<unknown>,
  };
  const answer = async (kind: string, options: any) => {
    device.asked.push([kind, options.publicKey]);
    const stopped = new Promise((_, stop) => options.signal?.addEventListener("abort", () => stop(options.signal.reason)));
    await Promise.race([device.wait, stopped]);
    if (device.says === "no") throw new DOMException("cancelled", "NotAllowedError");
    // Byte 32 says who was there: 1 = someone touched it, 4 = the person was checked.
    const flags = device.says === "yes" ? 1 + 4 : 1;
    const authenticatorData = Uint8Array.from([...Array(32).fill(0), flags, 0, 0, 0, 1]).buffer;
    return { id: "BwD_CQ", type: "public-key", rawId: KEY_ID.buffer, response: { authenticatorData, getAuthenticatorData: () => authenticatorData } };
  };
  vi.stubGlobal("navigator", {
    credentials: { create: (options: any) => answer("create", options), get: (options: any) => answer("get", options) },
  });
  return device;
}

let device: ReturnType<typeof fakeDevice>;
let kept: Map<string, string>;
/** Opens the app anew: what is on the device stays, what was in memory does not. */
const start = async () => {
  vi.resetModules();
  return import("@/core/lock/appLock");
};
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 26, 10), toFake: ["Date"] });
  kept = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
  device = fakeDevice();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("turning the lock on", () => {
  it("is off until it is asked for", async () => {
    const app = await start();
    app.leave();
    later(60 * MINUTE);
    app.comeBack();
    expect(app.appLock()).toBeNull();
    expect(device.asked).toEqual([]);
  });

  it("asks this device's own fingerprint, face or PIN, and is still on after a restart", async () => {
    const app = await start();
    expect(await app.turnOnLock()).toBe(true);
    expect(app.appLock()).toMatchObject({ locked: false, covered: false });
    const [[kind, options]] = device.asked;
    expect(kind).toBe("create");
    expect(options.authenticatorSelection).toMatchObject({ authenticatorAttachment: "platform", userVerification: "required" });
    expect((await start()).appLock()).not.toBeNull();
  });

  it("stays off when the device says no, or did not check who it was", async () => {
    for (const says of ["no", "no check"] as const) {
      device.says = says;
      const app = await start();
      expect(await app.turnOnLock()).toBe(false);
      expect(app.appLock()).toBeNull();
      expect((await start()).appLock()).toBeNull();
    }
  });

  it("is gone once turned off", async () => {
    const app = await start();
    await app.turnOnLock();
    app.turnOffLock();
    expect(app.appLock()).toBeNull();
    later(60 * MINUTE);
    expect((await start()).appLock()).toBeNull();
  });
});

describe("when it locks", () => {
  const on = async (minutes: number) => {
    const app = await start();
    await app.turnOnLock();
    app.askAgainAfter(minutes);
    return app;
  };

  it("after the app was away for the chosen time, not before", async () => {
    const app = await on(5);
    app.leave();
    later(5 * MINUTE - 1);
    app.comeBack();
    expect(app.appLock()!.locked).toBe(false);
    app.leave();
    later(5 * MINUTE);
    app.comeBack();
    expect(app.appLock()!.locked).toBe(true);
  });

  it("every time, when set to at once", async () => {
    const app = await on(0);
    app.leave();
    app.comeBack();
    expect(app.appLock()!.locked).toBe(true);
  });

  it("counts the same way when the app was closed", async () => {
    const app = await on(5);
    app.leave();
    later(4 * MINUTE);
    expect((await start()).appLock()!.locked).toBe(false);
    later(1 * MINUTE);
    expect((await start()).appLock()!.locked).toBe(true);
  });

  /** What the app does on its own for as long as it is on the screen. */
  const use = (app: { stillInUse: () => void }, minutes: number) => {
    for (let at = 0; at < minutes * 3; at++) {
      later(MINUTE / 3);
      app.stillInUse();
    }
  };

  it("not while it is used, however long that is", async () => {
    for (const minutes of [0, 5]) {
      const app = await on(minutes);
      use(app, 20);
      expect(app.appLock()!.locked).toBe(false);
    }
  });

  it("when the computer slept with the app open", async () => {
    for (const minutes of [0, 5]) {
      const app = await on(minutes);
      later(5 * MINUTE);
      app.stillInUse();
      expect(app.appLock()!.locked).toBe(true);
    }
  });

  it("when the phone stopped the app without telling it", async () => {
    const app = await on(5);
    use(app, 20);
    later(4 * MINUTE);
    expect((await start()).appLock()!.locked).toBe(false);
    later(1 * MINUTE);
    expect((await start()).appLock()!.locked).toBe(true);
  });

  it("when the clock was turned back, or the time is not known", async () => {
    const app = await on(5);
    app.leave();
    later(-60 * MINUTE);
    app.comeBack();
    expect(app.appLock()!.locked).toBe(true);
    const settings = Array.from(kept).filter(([, value]) => value.startsWith("{"));
    kept.clear();
    settings.forEach(([key, value]) => kept.set(key, value));
    expect((await start()).appLock()!.locked).toBe(true);
  });

  it("at once on Lock now, and a restart does not open it", async () => {
    const app = await on(30);
    app.lockNow();
    expect(app.appLock()!.locked).toBe(true);
    app.stillInUse();
    expect((await start()).appLock()!.locked).toBe(true);
  });

  it("says so when it was locked by hand, until the app is opened again", async () => {
    const app = await on(5);
    app.lockNow();
    expect(app.appLock()!.byHand).toBe(true);
    expect((await start()).appLock()!.byHand).toBe(false);
    app.openLock();
    app.leave();
    later(5 * MINUTE);
    app.comeBack();
    expect(app.appLock()).toMatchObject({ locked: true, byHand: false });
  });

  it("in every open window on Lock now, and in none once turned off in one", async () => {
    const one = await on(30);
    const other = await start();
    const tell = (key: string) => other.otherWindow({ key, newValue: kept.get(key) ?? null });
    expect(other.appLock()!.locked).toBe(false);
    one.lockNow();
    Array.from(kept.keys()).forEach(tell);
    expect(other.appLock()!.locked).toBe(true);
    const keys = Array.from(kept.keys());
    one.turnOffLock();
    keys.forEach(tell);
    expect(other.appLock()).toBeNull();
  });

  it("covers the books for as long as the app is away", async () => {
    const app = await on(5);
    app.leave();
    expect(app.appLock()!.covered).toBe(true);
    app.comeBack();
    expect(app.appLock()).toMatchObject({ covered: false, locked: false });
  });
});

describe("unlocking", () => {
  const locked = async () => {
    const app = await start();
    await app.turnOnLock();
    app.askAgainAfter(0);
    app.leave();
    app.comeBack();
    device.asked.length = 0;
    return app;
  };

  it("asks for the key it was turned on with, on this device", async () => {
    const app = await locked();
    expect(await app.unlock()).toBe(true);
    expect(app.appLock()!.locked).toBe(false);
    const [[kind, options]] = device.asked;
    expect([kind, options.userVerification]).toEqual(["get", "required"]);
    expect(options.allowCredentials).toHaveLength(1);
    expect(Array.from(options.allowCredentials[0].id)).toEqual([7, 0, 255, 9]);
  });

  it("stays locked when the finger is wrong, or nobody was checked", async () => {
    const app = await locked();
    for (const says of ["no", "no check"] as const) {
      device.says = says;
      expect(await app.unlock()).toBe(false);
      expect(app.appLock()!.locked).toBe(true);
    }
  });

  it("is not locked again by the phone's own window over the app", async () => {
    const app = await locked();
    let touch = () => {};
    device.wait = new Promise<void>((resolve) => (touch = resolve));
    const opened = app.unlock();
    app.leave();
    touch();
    expect(await opened).toBe(true);
    app.comeBack();
    expect(app.appLock()).toMatchObject({ locked: false, covered: false });
  });

  it("asks again when an earlier question was left without an answer", async () => {
    const app = await locked();
    device.wait = new Promise(() => {});
    const lost = app.unlock();
    device.wait = Promise.resolve();
    const again = app.unlock();
    expect(await lost).toBe(false);
    expect(await again).toBe(true);
    expect(app.appLock()!.locked).toBe(false);
  });

  it("opens with the password too, for when the finger does not work", async () => {
    const app = await locked();
    app.openLock();
    expect(app.appLock()).toMatchObject({ locked: false });
  });
});
