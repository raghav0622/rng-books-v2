import { beforeEach, describe, expect, it, vi } from "vitest";
// vi.mock below is hoisted, so this import already gets the fake Firestore.
import { deleteYearData } from "@/core/year/io";

// A tiny in-memory Firestore: enough for getDocs(query(where userId)) and batch deletes.
const store = new Map<string, { userId: string }>();
const deleted: string[] = [];
const batchSizes: number[] = [];

vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join("/") }),
  collection: (_db: unknown, ...path: string[]) => ({ path: path.join("/") }),
  where: (field: string, _op: string, value: string) => ({ field, value }),
  query: (col: { path: string }, filter: { field: string; value: string }) => ({ col, filter }),
  getDoc: vi.fn(),
  getDocs: async (q: { col: { path: string }; filter: { value: string } }) => ({
    docs: Array.from(store.entries())
      .filter(([path, data]) => path.startsWith(q.col.path + "/") && data.userId === q.filter.value)
      .map(([path]) => ({ id: path.split("/").pop(), ref: { path } })),
  }),
  writeBatch: () => {
    const ops: string[] = [];
    return {
      delete: (ref: { path: string }) => ops.push(ref.path),
      set: vi.fn(),
      commit: async () => {
        batchSizes.push(ops.length);
        ops.forEach((path) => {
          store.delete(path);
          deleted.push(path);
        });
      },
    };
  },
}));



beforeEach(() => {
  store.clear();
  deleted.length = 0;
  batchSizes.length = 0;
});

describe("deleteYearData", () => {
  it("removes every book, group, entry and voucher of the year", async () => {
    for (const name of ["accounts", "ledgers", "groups", "entries", "vouchers"]) {
      store.set(`fy/y1/${name}/a`, { userId: "u1" });
      store.set(`fy/y1/${name}/b`, { userId: "u1" });
    }
    await deleteYearData({} as never, "y1", "u1");
    expect(Array.from(store.keys())).toEqual([]);
    expect(deleted).toHaveLength(10);
  });

  it("leaves other years and other users' documents alone", async () => {
    store.set("fy/y1/accounts/mine", { userId: "u1" });
    store.set("fy/y1/accounts/someone-else", { userId: "u2" });
    store.set("fy/y2/accounts/other-year", { userId: "u1" });
    await deleteYearData({} as never, "y1", "u1");
    expect(Array.from(store.keys()).sort()).toEqual(["fy/y1/accounts/someone-else", "fy/y2/accounts/other-year"]);
  });

  it("deletes in batches below Firestore's 500 limit", async () => {
    for (let i = 0; i < 950; i++) store.set(`fy/y1/entries/e${i}`, { userId: "u1" });
    await deleteYearData({} as never, "y1", "u1");
    expect(store.size).toBe(0);
    expect(Math.max(...batchSizes)).toBeLessThanOrEqual(500);
    expect(batchSizes.length).toBeGreaterThan(1);
  });
});
