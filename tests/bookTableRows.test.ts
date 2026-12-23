import { describe, expect, it } from "vitest";
import { booksTableRows, type BookInfo } from "@/core/book/bookTableRows";
import { assembleYear } from "@/core/year/watch";
import { rootGroups } from "@/core/group/_schema";
import { BALANCE_SHEET_GROUP_ID, makeDraft } from "./helpers/yearFixture";

function setup() {
  const d = makeDraft();
  const banks = d.createGroup({ name: "Bank Accounts", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
  const cash = d.createGroup({ name: "Cash-in-Hand", type: "Account", group: BALANCE_SHEET_GROUP_ID } as never).id;
  const fd = d.createGroup({ name: "FDs", type: "Account", group: banks } as never).id;
  d.createAccount({ name: "SBI", group: banks });
  d.createAccount({ name: "BOB OD", group: banks });
  d.createAccount({ name: "BOB FDR", group: fd });
  d.createAccount({ name: "Cash", group: cash });
  const fy = assembleYear(d.data);
  const books = new Map<string, BookInfo>(fy.accounts.map((b) => [b.id, b]));
  const roots = rootGroups(fy.groups.filter((g) => g.type === "Account"));
  return { fy, books, roots, banks, fd };
}
const names = (rows: { name: string; depth: number }[]) => rows.map((r) => "  ".repeat(r.depth) + r.name);

describe("accounts and ledgers table", () => {
  it("puts groups first, then books, A to Z, at every level", () => {
    const { books, roots } = setup();
    expect(names(booksTableRows(roots, books, { sort: { key: "name", dir: "asc" } }))).toEqual([
      "Bank Accounts",
      "  FDs",
      "    BOB FDR",
      "  BOB OD",
      "  SBI",
      "Cash-in-Hand",
      "  Cash",
    ]);
  });

  it("hides what is in a closed group", () => {
    const { books, roots, banks } = setup();
    const rows = booksTableRows(roots, books, { sort: { key: "name", dir: "asc" }, closed: new Set([banks]) });
    expect(names(rows)).toEqual(["Bank Accounts", "Cash-in-Hand", "  Cash"]);
    expect(rows[0]).toMatchObject({ type: "group", open: false, books: 3 });
  });

  it("filters books and opens the groups above them", () => {
    const { books, roots, banks } = setup();
    expect(names(booksTableRows(roots, books, { sort: { key: "name", dir: "asc" }, filter: "bob", closed: new Set([banks]) }))).toEqual([
      "Bank Accounts",
      "  FDs",
      "    BOB FDR",
      "  BOB OD",
    ]);
    expect(names(booksTableRows(roots, books, { sort: { key: "name", dir: "asc" }, filter: "fds" }))).toEqual([
      "Bank Accounts",
      "  FDs",
      "    BOB FDR",
    ]);
  });

  it("sorts books by name the other way", () => {
    const { books, roots } = setup();
    const rows = booksTableRows(roots, books, { sort: { key: "name", dir: "desc" } });
    expect(names(rows).slice(0, 5)).toEqual(["Cash-in-Hand", "  Cash", "Bank Accounts", "  FDs", "    BOB FDR"]);
  });
});
