import { describe, expect, it } from "vitest";
import { attachmentProblem, fitWithin, MAX_PDF_BYTES } from "@/core/bills/shrinkImage";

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
