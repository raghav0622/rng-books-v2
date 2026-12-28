import { describe, expect, it } from "vitest";
import { dayInName } from "@/core/bills/sharedFiles";
import { addPicked, attachmentProblem, fitWithin, MAX_PDF_BYTES } from "@/core/bills/shrinkImage";

const file = (type: string, size = 1000, name = "x") => ({ type, size, name });

describe("files for an entry", () => {
  it("takes photos of any size, as they are made smaller", () => {
    expect(attachmentProblem(file("image/jpeg", 20 * 1024 * 1024))).toBeNull();
    expect(attachmentProblem(file("image/heic"))).toBeNull();
  });

  it("takes a PDF up to the limit", () => {
    expect(attachmentProblem(file("application/pdf", MAX_PDF_BYTES))).toBeNull();
    expect(attachmentProblem(file("application/pdf", MAX_PDF_BYTES + 1, "big.pdf"))).toBe("big.pdf is over 5 MB.");
  });

  it("says no to anything else by name", () => {
    expect(attachmentProblem(file("application/vnd.ms-excel", 1, "list.xls"))).toBe("list.xls is not a photo or a PDF.");
    expect(attachmentProblem(file("", 1, "notes"))).toBe("notes is not a photo or a PDF.");
  });
});

describe("photo size", () => {
  it("keeps the shape and never makes a photo bigger", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480 });
  });
});

describe("files picked for one entry", () => {
  const photo = (name: string) => new File(["x"], name, { type: "image/png" });
  const names = (files: { file: File }[]) => files.map((item) => item.file.name);

  it("adds them to those already there, each with an id of its own", () => {
    const first = addPicked([], [photo("a.png")]);
    const both = addPicked(first.files, [photo("b.png")]);
    expect([names(both.files), both.problem]).toEqual([["a.png", "b.png"], null]);
    expect(new Set(both.files.map((item) => item.id)).size).toBe(2);
  });

  it("keeps what can be attached and says why the rest cannot", () => {
    const { files, problem } = addPicked([], [photo("a.png"), new File(["x"], "list.xls", { type: "application/vnd.ms-excel" })]);
    expect([names(files), problem]).toEqual([["a.png"], "list.xls is not a photo or a PDF."]);
  });

  it("stops at five", () => {
    const four = addPicked([], ["1", "2", "3", "4"].map(photo)).files;
    const { files, problem } = addPicked(four, [photo("5"), photo("6")]);
    expect([names(files), problem]).toEqual([["1", "2", "3", "4", "5"], "An entry can have 5 attachments."]);
  });
});

describe("the day in a file's name", () => {
  const today = new Date(2026, 11, 26, 9, 30);
  const day = (name: string) => {
    const found = dayInName(name, today);
    return found && [found.getFullYear(), found.getMonth() + 1, found.getDate()];
  };

  it.each([
    ["Screenshot_20261226-101530_GPay.jpg", [2026, 12, 26]],
    ["Screenshot_2026-12-24-10-15-30-123_com.phonepe.app.jpg", [2026, 12, 24]],
    ["Screenshot_20261201101530.png", [2026, 12, 1]],
    ["IMG-20261225-WA0003.jpg", [2026, 12, 25]],
    ["WhatsApp Image 2026-12-20 at 10.15.30.jpeg", [2026, 12, 20]],
  ])("%s", (name, want) => expect(day(name)).toEqual(want));

  it.each([
    ["no day in it", "payment.png"],
    ["a long number, not a day", "T202612261015301234.pdf"],
    ["no such month", "20261345.png"],
    ["no such day", "bill-2026-02-31.pdf"],
    ["a day still to come", "Screenshot_20261227-101530.jpg"],
  ])("%s", (_, name) => expect(day(name)).toBeNull());
});
