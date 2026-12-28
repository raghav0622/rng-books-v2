import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));
vi.mock("firebase/auth", async (original) => ({
  ...((await original()) as object),
  onAuthStateChanged: (auth: { next?: unknown }, next: unknown) => ((auth.next = next), () => (auth.next = undefined)),
}));
vi.mock("@/core/device/deviceDb", async () => ({ deviceDb: new (await import("./helpers/memoryDevice")).MemoryDevice() }));

import { followSignIn, forgetPerson, getSignIn } from "@/core/auth/signIn";
import { deviceDb } from "@/core/device/deviceDb";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import type { MemoryDevice } from "./helpers/memoryDevice";

const asha = { id: "u1", name: "Asha Sharma", email: "asha@example.test", emailVerified: true };
const ravi = { id: "u2", name: "Ravi Verma", email: "ravi@example.test", emailVerified: true };
const store = deviceDb as unknown as MemoryDevice;
let server: FakeServer;
let auth: { next?: (account: { uid: string } | null) => void };
let stop: () => void;
/** The app is opened: what the first screen knows. */
const start = () => {
  auth = {};
  stop = followSignIn(auth as never, new FakeDevice(server) as never);
  return getSignIn();
};
const firebaseSays = (uid: string | null) => auth.next!(uid ? { uid } : null);
const isIn = (id: string) => vi.waitFor(() => expect(getSignIn()).toMatchObject({ person: { id }, confirmed: true }));

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
  stop?.();
  store.kept.clear();
  server = new FakeServer();
  server.put("user/u1", asha);
  server.put("user/u2", ravi);
});

describe("who uses the app", () => {
  it("is known at once at the next visit; Firebase confirms it behind the screen", async () => {
    expect(start()).toEqual({ person: null, confirmed: false });
    firebaseSays("u1");
    await isIn("u1");
    expect(getSignIn().person).toEqual(asha);
    expect(server.reads).toBe(1);

    stop();
    expect(start()).toEqual({ person: asha, confirmed: false });
    firebaseSays("u1");
    expect(getSignIn()).toEqual({ person: asha, confirmed: true });
    expect(server.reads).toBe(1);
  });

  it("nobody: the login page, but not before Firebase has said so", () => {
    expect(start()).toEqual({ person: null, confirmed: false });
    firebaseSays(null);
    expect(getSignIn()).toEqual({ person: null, confirmed: true });
  });

  it("someone new comes in as soon as the profile is written", async () => {
    server.docs.delete("user/u1");
    start();
    firebaseSays("u1");
    await vi.waitFor(() => expect(getSignIn()).toEqual({ person: null, confirmed: true }));
    server.put("user/u1", asha);
    server.tell();
    await isIn("u1");
  });

  it("signed out elsewhere: the books leave this device, what was not sent stays for that person", async () => {
    start();
    firebaseSays("u1");
    await isIn("u1");
    ["year/y1", "rows/y1/b1", "companies", "out/u1/y1/1", "aside/u1/y1/v1"].forEach((name) => store.kept.set(name, 1));
    stop();
    start();
    firebaseSays(null);
    expect(getSignIn()).toEqual({ person: null, confirmed: true });
    await vi.waitFor(() => expect(Array.from(store.kept.keys())).toEqual(["out/u1/y1/1", "aside/u1/y1/v1"]));
    stop();
    expect(start().person).toBeNull();
  });

  it("another person sees nothing of the one before", async () => {
    start();
    firebaseSays("u1");
    await isIn("u1");
    store.kept.set("year/y1", 1);
    firebaseSays("u2");
    expect(getSignIn()).toEqual({ person: null, confirmed: false });
    await isIn("u2");
    expect(store.kept.has("year/y1")).toBe(false);
  });

  it("logging out forgets the person before the app starts again", async () => {
    start();
    firebaseSays("u1");
    await isIn("u1");
    forgetPerson();
    stop();
    expect(start().person).toBeNull();
  });
});
