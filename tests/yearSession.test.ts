import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("firebase/firestore", async (original) => ({ ...((await original()) as object), ...(await import("./helpers/fakeFirestore")).firestore }));

import { storedOps } from "@/core/year/docs";
import { YearDraft } from "@/core/year/draft";
import { SAVE_FAILED } from "@/core/year/saveFailed";
import { YearSession } from "@/core/year/session";
import type { RemovedVoucher } from "@/core/year/draft";
import type { SimpleVoucher } from "@/core/voucher/_schema";
import { FakeDevice, FakeServer } from "./helpers/fakeFirestore";
import { MemoryDevice } from "./helpers/memoryDevice";
import { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID, emptyYearData } from "./helpers/yearFixture";

let server: FakeServer;
let ids: Record<"cash" | "bank" | "food" | "rent", string>;
let notes: string[];
let open: YearSession[];

/** One person's phone or computer: its own store and its own connection. */
class Device {
  store = new MemoryDevice();
  net = new FakeDevice(server);
  session!: YearSession;
  async open() {
    this.session = session(this.store, this.net);
    await this.session.start();
    this.session.connect();
    await vi.waitFor(() => expect(this.session.getState().status).toBe("ready"));
    return this;
  }
  /** Used for a while: every entry is here and the year is kept. */
  async used() {
    await this.open();
    await this.session.ensureVouchers();
    await settle(40);
    return this;
  }
  /** The app is gone without a word, as when a phone closes it. */
  close() {
    this.session.close();
  }
  offline() {
    this.net.online = false;
  }
  online() {
    this.net.online = true;
    this.session.wake();
  }
  post(from: keyof typeof ids, to: keyof typeof ids, amount: number) {
    return this.session.mutate((draft) => void draft.createSimpleVoucher({
      amount, date: new Date(2024, 4, 1), type: "DR", particular: "n" + amount,
      primaryBook: ids[from], primaryBookType: "account-book",
      secondaryBook: ids[to], secondaryBookType: to === "bank" ? "account-book" : "ledger-book",
    } as never), { books: [ids[from], ids[to]] });
  }
  /** Opened anew: the entries are here from the books' pages, their own documents are not. */
  async reopen() {
    await settle();
    this.close();
    this.net = new FakeDevice(server);
    return this.open();
  }
  entry(amount: number) {
    return this.session.fy()!.transactions.find((row) => row.amount === amount) as SimpleVoucher;
  }
  edit(from: number, to: number) {
    const entry = this.entry(from);
    return this.session.mutate((draft) => draft.updateSimpleVoucher(entry, { ...entry, amount: to } as never), { books: [entry.primaryBook, entry.secondaryBook] });
  }
  rows(book: keyof typeof ids) {
    return (this.session.fy()!.accounts.find((a) => a.id === ids[book]) ?? this.session.fy()!.ledgers.find((l) => l.id === ids[book]))!.transactions.map((row) => row.amount);
  }
  async sent() {
    await vi.waitFor(() => expect(this.session.unsent).toBe(0));
  }
}
const onServer = (book: keyof typeof ids) => (server.docs.get("fy/fy-test/entries/" + ids[book])?.data.transactions ?? []).map((row: any) => row.amount);
const historyOnServer = (id: string) => (server.docs.get("fy/fy-test/vouchers/" + id)!.data.history ?? []).map((change: any) => change.amount);
const balanceOnServer = (book: "cash" | "bank") => server.docs.get("fy/fy-test/accounts/" + ids[book])!.data.balance;
const settle = (ms = 25) => new Promise((resolve) => setTimeout(resolve, ms));
const session = (device: MemoryDevice, db: FakeDevice) => {
  const made = new YearSession({ userId: "u1", yearId: "fy-test", device, db: db as never, saveAfter: 5 });
  open.push(made);
  return made;
};
const waitingOn = (device: MemoryDevice) => Array.from(device.kept.keys()).filter((key) => key.startsWith("out/"));

beforeEach(() => {
  open?.forEach((session) => session.close());
  open = [];
  notes = [];
  server = new FakeServer();
  const target = new EventTarget();
  target.addEventListener(SAVE_FAILED, (event) => notes.push((event as CustomEvent).detail));
  vi.stubGlobal("window", target);
  vi.stubGlobal("navigator", { onLine: true });
  const draft = new YearDraft(emptyYearData(), new FakeDevice(server) as never);
  ids = {
    cash: draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID }).id,
    bank: draft.createAccount({ name: "Bank", group: BALANCE_SHEET_GROUP_ID }).id,
    food: draft.createLedger({ name: "Food", group: CAPITAL_ACCOUNT_GROUP_ID }).id,
    rent: draft.createLedger({ name: "Rent", group: CAPITAL_ACCOUNT_GROUP_ID }).id,
  };
  Object.keys(draft.data.groups).forEach((id) => draft.dirty.groups.add(id));
  Object.values(ids).forEach((id) => draft.dirty.entries.add(id));
  draft.sign("first");
  storedOps(draft.operations()).forEach(({ at, data }) => server.put(["fy/fy-test", at].filter(Boolean).join("/"), data!));
  server.put("company/co1", { id: "co1", name: "Test Co", panCard: "", userId: "u1", fy: [] });
  server.reads = server.writes = 0;
});

describe("opening a year", () => {
  it("comes from the device at once, and asks the server only if anything changed", async () => {
    const phone = await new Device().used();
    await phone.post("cash", "food", 100);
    await phone.sent();
    await settle();
    phone.close();

    server.reads = 0;
    // Before the server is asked at all.
    const again = session(phone.store, new FakeDevice(server));
    await again.start();
    expect(again.getState().status).toBe("ready");
    expect(again.fy()!.accounts.map((a) => a.name)).toEqual(["Cash", "Bank"]);
    expect(again.fy()!.transactions.map((row) => row.amount)).toEqual([100]);
    expect(again.hasEntries(ids.cash)).toBe(true);
    expect(server.reads).toBe(0);
    again.connect();
    await settle();
    // The header of the year and the company.
    expect(server.reads).toBe(2);
  });

  it("reads only the books another device wrote", async () => {
    const phone = await new Device().used();
    phone.close();
    const computer = await new Device().open();
    await computer.post("cash", "food", 100);
    await computer.sent();

    server.reads = 0;
    await phone.open();
    await vi.waitFor(() => expect(phone.rows("cash")).toEqual([100]));
    expect(phone.rows("food")).toEqual([100]);
    expect(phone.session.fy()!.accounts[0].balance).toBe(-100);
    // Header, company, two books and their two lists of entries.
    expect(server.reads).toBe(6);
  });

  it("hears of the other device's entry while it is open", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    await computer.post("bank", "rent", 70);
    await vi.waitFor(() => expect(phone.rows("rent")).toEqual([70]));
    await phone.post("bank", "rent", 30);
    await vi.waitFor(() => expect(computer.rows("bank")).toEqual([70, 30]));
    expect(onServer("bank")).toEqual([70, 30]);
    expect(notes).toEqual([]);
  });

  it("reads everything when an older version of the app saved in between", async () => {
    const phone = await new Device().used();
    phone.close();
    const header = server.docs.get("fy/fy-test")!.data;
    server.put("fy/fy-test", { ...header, revision: header.revision + 1 });
    server.put("fy/fy-test/accounts/" + ids.cash, { ...server.docs.get("fy/fy-test/accounts/" + ids.cash)!.data, name: "Cash in hand" });
    await phone.open();
    await vi.waitFor(() => expect(phone.session.fy()!.accounts[0].name).toBe("Cash in hand"));
  });

  it("takes a lock set elsewhere without reading the books", async () => {
    const phone = await new Device().used();
    server.reads = 0;
    server.put("fy/fy-test", { locked: true }, true);
    server.tell();
    await vi.waitFor(() => expect(phone.session.fy()!.locked).toBe(true));
    expect(server.reads).toBe(1);
  });

  it("a save made while the year was being read the first time is not taken for old", async () => {
    const computer = await new Device().used();
    const phone = new Device();
    const first = server.one.bind(server);
    let saved: Promise<void> | null = null;
    // The computer saves just as the phone has read the header.
    server.one = ((path: string, ...rest: [any, any]) => {
      if (path === "fy/fy-test" && !saved) saved = computer.post("cash", "food", 100);
      return first(path, ...rest);
    }) as never;
    await phone.open();
    await saved;
    await computer.sent();
    await phone.session.ensureAllEntries();
    await vi.waitFor(() => expect(phone.rows("cash")).toEqual([100]));
    await phone.post("cash", "food", 7);
    await phone.sent();
    expect(onServer("cash")).toEqual([100, 7]);
    expect(balanceOnServer("cash")).toBe(-107);
  });

  it("shows entries that wait even when the year itself was not kept yet", async () => {
    const phone = await new Device().used();
    phone.net.hold();
    await phone.post("cash", "food", 100);
    phone.close();
    Array.from(phone.store.kept.keys()).forEach((key) => !key.startsWith("out/") && phone.store.kept.delete(key));
    phone.net = new FakeDevice(server);
    server.refuse = () => "unavailable";
    await phone.open();
    expect(phone.rows("cash")).toEqual([100]);
    server.refuse = () => null;
    phone.session.wake();
    await phone.sent();
    expect(onServer("cash")).toEqual([100]);
  });

  it("without internet and without a copy, what Firestore remembers is shown but never written over newer books", async () => {
    const phone = await new Device().used();
    phone.close();
    // Firestore on the phone hears of the new header, but not of the books behind it.
    const computer = await new Device().used();
    await computer.post("cash", "food", 100);
    await computer.sent();
    phone.net.cache.set("fy/fy-test", server.docs.get("fy/fy-test")!);
    phone.store.kept.clear();
    phone.net.online = false;
    await phone.open();
    await phone.post("cash", "food", 9);
    phone.online();
    await phone.sent();
    expect(onServer("cash").sort()).toEqual([100, 9]);
    expect(balanceOnServer("cash")).toBe(-109);
  });

  it("says so when there is no such year", async () => {
    server.docs.clear();
    const none = session(new MemoryDevice(), new FakeDevice(server));
    await none.start();
    none.connect();
    await vi.waitFor(() => expect(none.getState().status).toBe("missing"));
  });
});

describe("saving", () => {
  it("is on the screen and on the device while the server has not heard of it", async () => {
    const phone = await new Device().used();
    const free = phone.net.hold();
    await phone.post("cash", "food", 100);
    expect(phone.rows("cash")).toEqual([100]);
    // The next one does not wait for it.
    await phone.post("cash", "food", 50);
    expect(phone.rows("cash")).toEqual([100, 50]);
    expect(onServer("cash")).toEqual([]);
    expect(waitingOn(phone.store)).toHaveLength(2);
    free();
    await phone.sent();
    expect(onServer("cash")).toEqual([100, 50]);
    await vi.waitFor(() => expect(waitingOn(phone.store)).toEqual([]));
    expect(await phone.session.whenSaved()).toBe(true);
  });

  it("an app closed right after Save sends it at the next opening", async () => {
    const phone = await new Device().used();
    phone.net.hold();
    await phone.post("cash", "food", 100);
    phone.close();
    expect(onServer("cash")).toEqual([]);

    phone.net = new FakeDevice(server);
    await phone.open();
    expect(phone.rows("cash")).toEqual([100]);
    await phone.sent();
    expect(onServer("cash")).toEqual([100]);
    expect(balanceOnServer("cash")).toBe(-100);
  });

  it("is not entered twice when only the server's answer was lost", async () => {
    const phone = await new Device().used();
    server.committed = () => {
      phone.net.online = false;
      phone.close();
      server.committed = () => undefined;
    };
    await phone.post("cash", "food", 100);
    await vi.waitFor(() => expect(onServer("cash")).toEqual([100]));
    await settle();

    phone.net = new FakeDevice(server);
    await phone.open();
    await phone.sent();
    await phone.post("cash", "food", 5);
    await phone.sent();
    expect(onServer("cash")).toEqual([100, 5]);
    expect(phone.rows("cash")).toEqual([100, 5]);
    expect(notes).toEqual([]);
  });

  it("what waits here without internet must not be cleared by the browser", async () => {
    const phone = await new Device().used();
    await phone.post("cash", "food", 100);
    await phone.sent();
    expect(phone.store.asked).toBe(0);
    phone.offline();
    vi.stubGlobal("navigator", { onLine: false });
    await phone.post("cash", "food", 50);
    expect(phone.store.asked).toBe(1);
  });

  it("nor are many made without internet, more than the year remembers the saves of", async () => {
    const phone = await new Device().used();
    phone.offline();
    const amounts = Array.from({ length: 45 }, (_, i) => 101 + i);
    for (const amount of amounts) await phone.post("cash", "food", amount);
    server.committed = () => {
      phone.net.online = false;
      server.committed = () => undefined;
    };
    phone.online();
    await vi.waitFor(() => expect(onServer("cash")).toEqual(amounts));
    await settle();
    expect(phone.session.unsent).toBe(45);
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toEqual(amounts);
    expect(notes).toEqual([]);
  });

  it("changes made without internet go out together in one write of each book", async () => {
    const phone = await new Device().used();
    phone.offline();
    for (let amount = 1; amount <= 10; amount += 1) await phone.post("cash", "food", amount);
    expect(await phone.session.whenSaved()).toBe(true);
    phone.close();
    await phone.open();
    expect(phone.rows("cash")).toHaveLength(10);
    server.writes = 0;
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // Header, two books, their two lists, ten entries.
    expect(server.writes).toBe(15);
  });

  it("is taken back with a note when the server refuses it", async () => {
    const phone = await new Device().used();
    await phone.post("cash", "food", 100);
    await phone.sent();
    server.refuse = () => "permission-denied";
    await phone.post("cash", "food", 50);
    expect(await phone.session.whenSaved()).toBe(false);
    expect(phone.rows("cash")).toEqual([100]);
    expect(notes).toHaveLength(1);
    server.refuse = () => null;
    await phone.post("cash", "food", 7);
    await phone.sent();
    expect(onServer("cash")).toEqual([100, 7]);
  });

  it("keeps the entry aside when it is taken back, and what was sent before it stays", async () => {
    const phone = await new Device().used();
    phone.offline();
    await phone.post("cash", "food", 1);
    await phone.post("cash", "food", 2);
    await phone.post("cash", "food", 3);
    // Only the second one is refused, however it is sent.
    const second = phone.session.fy()!.accounts[0].transactions[1].id;
    server.refuse = (path) => (path === "fy/fy-test/vouchers/" + second ? "invalid-argument" : null);
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toEqual([1]);
    expect(phone.rows("cash")).toEqual([1]);
    expect((await phone.session.notSaved()).map(({ voucher }) => voucher.amount).sort()).toEqual([2, 3]);
    expect(notes).toHaveLength(1);
  });

  it("waits and tries again when the server has a problem of its own", async () => {
    const phone = await new Device().used();
    server.refuse = () => "resource-exhausted";
    await phone.post("cash", "food", 100);
    expect(await phone.session.whenSaved()).toBe(true);
    expect(phone.session.unsent).toBe(1);
    expect(notes).toEqual([]);
    server.refuse = () => null;
    phone.session.wake();
    await phone.sent();
    expect(onServer("cash")).toEqual([100]);
  });

  it("sends more than one write can hold, and starts over when it was cut off", async () => {
    const phone = await new Device().used();
    const many = (from: number) =>
      phone.session.mutate((draft) => {
        for (let i = 0; i < 450; i += 1) {
          draft.createSimpleVoucher({
            amount: from + i, date: new Date(2024, 4, 1), type: "DR", particular: "n",
            primaryBook: ids.cash, primaryBookType: "account-book", secondaryBook: ids.food, secondaryBookType: "ledger-book",
          } as never);
        }
      }, { books: [ids.cash, ids.food] });
    // The connection goes after the first part.
    let parts = 0;
    server.committed = () => {
      parts += 1;
      if (parts === 1) phone.net.online = false;
    };
    await many(1);
    await vi.waitFor(() => expect(parts).toBe(1));
    await settle();
    expect(phone.session.unsent).toBe(1);
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toHaveLength(450);
    expect(server.under("fy/fy-test/vouchers")).toHaveLength(450);
    expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(450);
  });

  it("a change that cannot be made is refused before anything is shown", async () => {
    const phone = await new Device().open();
    await expect(phone.session.mutate((draft) => void draft.createAccount({ name: "Cash", group: BALANCE_SHEET_GROUP_ID }))).rejects.toThrow(/already in use/);
    expect(phone.session.fy()!.accounts).toHaveLength(2);
    expect(phone.session.unsent).toBe(0);
  });

  it("still sends when the device cannot keep anything", async () => {
    const phone = new Device();
    phone.store.broken = true;
    await phone.open();
    await phone.post("cash", "food", 100);
    await phone.sent();
    expect(onServer("cash")).toEqual([100]);
  });
});

describe("the edit history, which only the server has", () => {
  /** An entry made and changed on the computer: the phone has it as the books show it. */
  const editedElsewhere = async () => {
    const computer = await new Device().used();
    await computer.post("cash", "food", 100);
    await computer.edit(100, 110);
    await computer.sent();
    computer.close();
    return new Device().used();
  };

  it("goes on from there though the edit did not wait for it", async () => {
    const phone = await editedElsewhere();
    const { id } = phone.entry(110);
    const free = phone.net.hold();
    await phone.edit(110, 120);
    await phone.edit(120, 130);
    expect(phone.rows("food")).toEqual([130]);
    free();
    await phone.sent();
    expect(historyOnServer(id)).toEqual([100, 110, 120]);
    await phone.edit(130, 140);
    await phone.sent();
    expect(historyOnServer(id)).toEqual([100, 110, 120, 130]);
    // The history window reads it.
    await phone.session.ensureVoucher(id);
    expect(phone.session.getVoucher(id)!.history!.map((change) => change.amount)).toEqual([100, 110, 120, 130]);
    expect(phone.session.getVoucher(id)!.amount).toBe(140);
  });

  it("comes back with a deleted entry, by Undo and from the list of deleted entries", async () => {
    const phone = await editedElsewhere();
    const { id } = phone.entry(110);
    const remove = async () => {
      let taken!: RemovedVoucher;
      await phone.session.mutate((draft) => void (taken = draft.takeVoucher(phone.entry(110))), { books: [ids.cash, ids.food] });
      return taken;
    };
    const undo = await remove();
    await phone.sent();
    expect(server.docs.has("fy/fy-test/vouchers/" + id)).toBe(false);
    await phone.session.mutate((draft) => draft.restoreVoucher(undo), { books: [ids.cash, ids.food] });
    await phone.sent();
    expect(historyOnServer(id)).toEqual([100]);

    phone.close();
    phone.store = new MemoryDevice();
    await phone.used();
    await remove();
    await phone.sent();
    // Another save writes the header again.
    await phone.post("cash", "rent", 5);
    await phone.sent();
    const kept = phone.session.fy()!.deletedEntries!.map((item) => item.voucher);
    await phone.session.mutate((draft) => void draft.putBack(kept), { books: [ids.cash, ids.food] });
    await phone.sent();
    expect(historyOnServer(id)).toEqual([100]);
    expect(phone.rows("food")).toEqual([110]);
  });

  it("a change of the whole year does not bring back what is deleted here and not sent yet", async () => {
    const phone = await new Device().used();
    await phone.post("cash", "food", 100);
    await phone.post("cash", "food", 5);
    await phone.sent();
    await phone.reopen();
    server.refuse = () => "unavailable";
    const gone = phone.entry(100);
    await phone.session.mutate((draft) => void draft.takeVoucher(gone), { books: [ids.cash, ids.food] });
    await phone.edit(5, 6);
    await phone.session.mutate((draft) => draft.mergeLedgers(ids.food, ids.rent), { fullYear: true });
    server.refuse = () => null;
    phone.session.wake();
    await phone.sent();
    expect(onServer("rent")).toEqual([6]);
    expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(1);
    expect(server.under("fy/fy-test/vouchers")).toHaveLength(1);
    const [left] = server.under("fy/fy-test/vouchers");
    expect(server.docs.get(left)!.data.amount).toBe(6);
  });
});

describe("two devices at the same books", () => {
  it("entries made without internet go in beside those of the other device", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    phone.offline();
    await phone.post("cash", "food", 11);
    await phone.post("cash", "rent", 12);
    await computer.post("cash", "food", 20);
    await computer.post("bank", "rent", 21);
    await computer.sent();

    phone.online();
    await vi.waitFor(() => expect(onServer("cash").sort()).toEqual([11, 12, 20]));
    await phone.sent();
    expect(onServer("food").sort()).toEqual([11, 20]);
    expect(onServer("rent").sort()).toEqual([12, 21]);
    expect(balanceOnServer("cash")).toBe(-43);
    expect(phone.rows("rent").sort()).toEqual([12, 21]);
    await vi.waitFor(() => expect(computer.rows("cash").sort()).toEqual([11, 12, 20]));
    expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(4);
    expect(notes).toEqual([]);
  });

  it("so do entries in a book that was made without internet", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    phone.offline();
    await phone.session.mutate((draft) => {
      ids.rent = draft.createLedger({ name: "Petrol", group: CAPITAL_ACCOUNT_GROUP_ID }).id;
    });
    await phone.post("cash", "rent", 90);
    await computer.post("cash", "food", 20);
    await computer.sent();
    phone.online();
    await vi.waitFor(() => expect(onServer("rent")).toEqual([90]));
    expect(onServer("cash").sort()).toEqual([20, 90]);
    expect(phone.session.fy()!.ledgers.map((l) => l.name).sort()).toEqual(["Food", "Petrol", "Rent"]);
    expect(notes).toEqual([]);
  });

  it("tells when a change of an old entry could not be kept, and leaves the other device's books alone", async () => {
    const phone = await new Device().used();
    await phone.post("cash", "food", 100);
    await phone.sent();
    const computer = await new Device().used();
    phone.offline();
    const [entry] = phone.session.fy()!.accounts[0].transactions;
    await phone.session.mutate((draft) => draft.deleteVoucher(entry), { books: [ids.cash, ids.food] });
    await phone.post("cash", "rent", 5);
    await computer.post("cash", "food", 20);
    await computer.sent();
    phone.online();
    await vi.waitFor(() => expect(onServer("rent")).toEqual([5]));
    expect(onServer("cash").sort()).toEqual([100, 20, 5]);
    expect(phone.rows("cash").sort()).toEqual([100, 20, 5]);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/another device/i);
  });

  it("two saves at the same moment are both kept", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    await Promise.all([phone.post("cash", "food", 1), computer.post("cash", "food", 2)]);
    await Promise.all([phone.sent(), computer.sent()]);
    expect(onServer("cash").sort()).toEqual([1, 2]);
    await vi.waitFor(() => expect(phone.rows("food").sort()).toEqual([1, 2]));
    await vi.waitFor(() => expect(computer.rows("food").sort()).toEqual([1, 2]));
    expect(notes).toEqual([]);
  });

  it("an entry made without internet and changed after keeps the change", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    phone.offline();
    await phone.post("cash", "food", 11);
    const [made] = phone.session.fy()!.accounts[0].transactions;
    await phone.session.mutate((draft) => draft.setVoucherBills(made.id, [{ name: "bill.jpg" }] as never), { books: [ids.cash, ids.food] });
    await phone.session.mutate(
      (draft) => draft.updateSimpleVoucher(draft.getVoucher(made.id) as never, { ...made, amount: 15 } as never),
      { books: [ids.cash, ids.food] }
    );
    await computer.post("cash", "food", 20);
    await computer.sent();
    phone.online();
    await phone.sent();
    expect(onServer("cash").sort()).toEqual([15, 20]);
    expect(server.docs.get("fy/fy-test/vouchers/" + made.id)!.data).toMatchObject({ amount: 15, bills: [{ name: "bill.jpg" }] });
    expect(notes).toEqual([]);
  });

  it("an entry made before the year was locked elsewhere is kept aside, not written", async () => {
    const [phone] = await Promise.all([new Device().used()]);
    phone.offline();
    await phone.post("cash", "food", 44);
    server.put("fy/fy-test", { locked: true }, true);
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toEqual([]);
    expect(phone.session.fy()!.locked).toBe(true);
    expect(phone.rows("cash")).toEqual([]);
    expect((await phone.session.notSaved()).map(({ voucher }) => voucher.amount)).toEqual([44]);
    expect(notes[0]).toMatch(/locked/);
  });

  it("half of a big save does not cover what another device saved in between", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    let parts = 0;
    server.committed = () => {
      parts += 1;
      if (parts === 1) phone.net.online = false;
    };
    await phone.session.mutate((draft) => {
      for (let i = 0; i < 450; i += 1) {
        draft.createSimpleVoucher({
          amount: 1000 + i, date: new Date(2024, 4, 1), type: "DR", particular: "n",
          primaryBook: ids.cash, primaryBookType: "account-book", secondaryBook: ids.food, secondaryBookType: "ledger-book",
        } as never);
      }
    }, { books: [ids.cash, ids.food] });
    await vi.waitFor(() => expect(parts).toBe(1));
    await settle();
    await computer.post("cash", "food", 5);
    await computer.sent();
    phone.online();
    await phone.sent();
    expect(onServer("cash")).toHaveLength(451);
    expect(onServer("food")).toContain(5);
    expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(451);
  });

  it("a change left by a window that was closed is sent by the one still open", async () => {
    const phone = await new Device().used();
    const other = session(phone.store, new FakeDevice(server));
    await other.start();
    other.connect();
    await settle();
    phone.net.hold();
    await phone.post("cash", "food", 100);
    phone.close();
    await other.pickUp(0);
    await vi.waitFor(() => expect(onServer("cash")).toEqual([100]));
    await vi.waitFor(() => expect(other.fy()!.accounts[0].balance).toBe(-100));
    await vi.waitFor(() => expect(waitingOn(phone.store)).toEqual([]));
  });

  it("and one left only a moment ago is looked at again soon", async () => {
    const phone = await new Device().used();
    const other = session(phone.store, new FakeDevice(server));
    other.connect();
    await vi.waitFor(() => expect(other.getState().status).toBe("ready"));
    phone.offline();
    await phone.post("cash", "food", 31);
    phone.close();
    await other.pickUp(100);
    expect(other.unsent).toBe(0);
    await vi.waitFor(() => expect(onServer("cash")).toEqual([31]));
  });

  describe("entries made without internet in two windows of one browser", () => {
    /** Both windows stood at the same state of the year, so neither knows of the other's entry. */
    const twoWindows = async () => {
      const phone = await new Device().used();
      const other = new Device();
      other.store = phone.store;
      await other.used();
      phone.offline();
      other.offline();
      await phone.post("cash", "food", 11);
      phone.close();
      await other.post("cash", "food", 22);
      return other;
    };
    const bothThere = async (window: Device) => {
      await vi.waitFor(() => expect(onServer("cash").sort()).toEqual([11, 22]));
      await window.sent();
      expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(2);
      expect(balanceOnServer("cash")).toBe(-33);
      expect(window.rows("food").sort()).toEqual([11, 22]);
      await vi.waitFor(() => expect(waitingOn(window.store)).toEqual([]));
      expect(notes).toEqual([]);
    };

    it("are both sent by the one still open", async () => {
      const other = await twoWindows();
      await other.session.pickUp(0);
      other.online();
      await bothThere(other);
    });

    it("are both sent at the next opening", async () => {
      const other = await twoWindows();
      await other.reopen();
      await bothThere(other);
    });

    it("are both there when one had arrived and only its answer was lost", async () => {
      const other = await twoWindows();
      server.committed = () => {
        other.net.online = false;
        server.committed = () => undefined;
      };
      other.online();
      await vi.waitFor(() => expect(onServer("cash")).toEqual([22]));
      await settle();
      expect(other.session.unsent).toBe(1);
      await other.session.pickUp(0);
      other.online();
      await bothThere(other);
    });

    it("do not cost the change of an older entry that is on the screen", async () => {
      const phone = await new Device().used();
      await phone.post("cash", "food", 100);
      await phone.sent();
      await settle();
      const other = new Device();
      other.store = phone.store;
      await other.used();
      phone.offline();
      other.offline();
      await phone.post("cash", "food", 11);
      phone.close();
      await other.edit(100, 90);
      await other.session.pickUp(0);
      other.online();
      await vi.waitFor(() => expect(onServer("cash").sort()).toEqual([11, 90]));
      expect(notes).toEqual([]);
    });

    it("are both there when one window was worked on further, and that comes along", async () => {
      const other = await twoWindows();
      await other.edit(22, 24);
      await other.reopen();
      await vi.waitFor(() => expect(onServer("cash").sort()).toEqual([11, 24]));
    });
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("one that is found at request %i of another save is sent too", async (moment) => {
    const phone = await new Device().used();
    const other = new Device();
    other.store = phone.store;
    await other.used();
    phone.net.hold();
    await phone.post("cash", "food", 11);
    phone.close();
    // Another device saved, so this window's entry has to be put in beside it.
    const computer = await new Device().used();
    other.offline();
    await other.post("cash", "food", 22);
    await computer.post("cash", "food", 33);
    await computer.sent();

    let requests = 0;
    const reach = other.net.reach.bind(other.net);
    other.net.reach = async () => {
      requests += 1;
      if (requests === moment) await other.session.pickUp(0);
      await reach();
    };
    other.online();
    await vi.waitFor(() => expect(onServer("cash").sort()).toEqual([11, 22, 33]));
    await other.sent();
    await vi.waitFor(() => expect(waitingOn(phone.store)).toEqual([]));
    expect(requests).toBeGreaterThanOrEqual(moment);
    expect(server.docs.get("fy/fy-test")!.data.transactionIds).toHaveLength(3);
    expect(notes).toEqual([]);
  });

  it("keeps an entry aside when its book is gone", async () => {
    const [phone, computer] = await Promise.all([new Device().used(), new Device().used()]);
    phone.offline();
    await phone.post("cash", "food", 33);
    await computer.session.mutate((draft) => draft.deleteLedger(ids.food), { fullYear: true });
    await computer.sent();
    phone.online();
    await phone.sent();
    expect(notes).toHaveLength(1);
    expect((await phone.session.notSaved()).map(({ voucher }) => voucher.amount)).toEqual([33]);
  });
});
