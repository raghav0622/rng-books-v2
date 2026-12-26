import { expect, it } from "vitest";
import { CreateOrUpdateCompanySchema } from "@/core/company/_schema";

it("keeps a PAN in capitals and without spaces, however it is typed", () => {
  expect(CreateOrUpdateCompanySchema.parse({ name: "Asha Sharma", panCard: " abcde 1234f " }).panCard).toBe("ABCDE1234F");
});

it("says how long a PAN is when one is too short", () => {
  const result = CreateOrUpdateCompanySchema.safeParse({ name: "Asha Sharma", panCard: "abcde12" });
  expect(result.error?.issues[0].message).toBe("PAN is 10 characters, e.g. ABCDE1234F");
});
