import { describe, expect, it } from "vitest";
import { BOOT_SCRIPT } from "../app/bootFrame";
import { STATEMENTS_LOOK, statementsLook } from "../core/report/statementsLook";

/** What the script puts on the page before anything is drawn. */
function marks(path: string, kept: Record<string, string>) {
  const document = { documentElement: { dataset: {} as Record<string, string> } };
  const localStorage = { getItem: (key: string) => kept[key] ?? null };
  new Function("location", "localStorage", "document", BOOT_SCRIPT)({ pathname: path }, localStorage, document);
  return Object.keys(document.documentElement.dataset);
}
const person = { "rng-books:person": "{}" };

describe("what is seen before the app is there", () => {
  it("is no frame of books where nobody has signed in, and none before the docs", () => {
    expect(marks("/company/fy-1", {})).toEqual(["shown"]);
    expect(marks("/docs", person)).toEqual(["shown"]);
    expect(marks("/", person)).toEqual([]);
  });

  it("is a table where the Statements open as one", () => {
    expect(marks("/company/fy-1", person)).toEqual(["table"]);
    expect(marks("/company/fy-1", { ...person, [STATEMENTS_LOOK]: "table" })).toEqual(["table"]);
  });

  it("is blocks for Statements in cards and for all other pages", () => {
    expect(marks("/company/fy-1", { ...person, [STATEMENTS_LOOK]: "cards" })).toEqual([]);
    expect(marks("/company/fy-1/accounts", person)).toEqual([]);
  });
});

describe("how the Statements page is shown", () => {
  it("is as in the report until cards are chosen on this device", () => {
    expect(statementsLook(null)).toBe("table");
    expect(statementsLook("cards")).toBe("cards");
    expect(statementsLook("something else")).toBe("table");
  });
});
