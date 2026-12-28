import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));
vi.mock("@/core/device/deviceDb", async () => ({ deviceDb: new (await import("./helpers/memoryDevice")).MemoryDevice() }));

import { companiesOf, forgetCompanies } from "@/core/company/list";
import { deviceDb } from "@/core/device/deviceDb";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import type { MemoryDevice } from "./helpers/memoryDevice";

const store = deviceDb as unknown as MemoryDevice;
let server: FakeServer;
let net: FakeDevice;
const company = (id: string, name: string) => ({ id, name, panCard: "ABCPE1234F", userId: "u1", fy: [{ id: "y-" + id, name: "2026-27", fyStart: new Date(2026, 3, 1), fyEnd: new Date(2027, 2, 31), locked: false, companyId: id }] });
const names = () => companiesOf("u1").get()?.map((item) => item.name);
/** The app is started anew. */
const again = () => {
  forgetCompanies();
  net = new FakeDevice(server);
  return companiesOf("u1");
};

beforeEach(() => {
  store.kept.clear();
  server = new FakeServer();
  server.put("company/a", company("a", "Asha Sharma"));
  server.put("company/b", company("b", "Sharma Studio"));
  again();
});

describe("the list of companies", () => {
  it("comes from the device at the next visit, and then follows the server", async () => {
    companiesOf("u1").connect(net as never);
    await companiesOf("u1").ready;
    expect(names()).toEqual(["Asha Sharma", "Sharma Studio"]);
    await vi.waitFor(() => expect(store.kept.has("companies")).toBe(true));

    const next = again();
    expect(next.get()).toBeNull();
    await next.ready;
    expect(names()).toEqual(["Asha Sharma", "Sharma Studio"]);
    expect(next.get()![0].fy[0].fyEnd).toEqual(new Date(2027, 2, 31));

    const seen = vi.fn();
    next.subscribe(seen);
    next.connect(net as never);
    await new Promise((resolve) => setTimeout(resolve, 20));
    // The same list again is no news.
    expect(seen).not.toHaveBeenCalled();
    server.put("company/b", company("b", "Sharma Design Studio"));
    server.tell();
    await vi.waitFor(() => expect(names()).toEqual(["Asha Sharma", "Sharma Design Studio"]));
  });

  it("is not emptied by what Firestore remembers without internet", async () => {
    companiesOf("u1").connect(net as never);
    await companiesOf("u1").ready;
    await vi.waitFor(() => expect(store.kept.has("companies")).toBe(true));
    const next = again();
    await next.ready;
    net.online = false;
    let answer!: (snap: unknown) => void;
    const { firestore } = await import("./helpers/fakeFirestore");
    const watch = vi.spyOn(firestore, "onSnapshot").mockImplementation(((_: unknown, run: (snap: unknown) => void) => ((answer = run), () => undefined)) as never);
    next.connect(net as never);
    if (answer) answer({ docs: [], metadata: { fromCache: true, hasPendingWrites: false } });
    expect(names()).toEqual(["Asha Sharma", "Sharma Studio"]);
    watch.mockRestore();
  });

  it("belongs to one person", async () => {
    companiesOf("u1").connect(net as never);
    await companiesOf("u1").ready;
    await vi.waitFor(() => expect(store.kept.has("companies")).toBe(true));
    const other = companiesOf("u2");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(other.get()).toBeNull();
  });
});
