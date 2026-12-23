import { describe, expect, it } from "vitest";
import { reviveFyFromWorker, serializeFyForWorker } from "@/core/report-pdf/serializeFy";
import { fireDateString } from "@/schema-utils";

/** Behaves like a Firestore Timestamp: toDate, and toJSON that drops it. */
class FakeTimestamp {
  constructor(private ms: number) {}
  get seconds() {
    return Math.floor(this.ms / 1000);
  }
  get nanoseconds() {
    return (this.ms % 1000) * 1e6;
  }
  toDate() {
    return new Date(this.ms);
  }
  toJSON() {
    return { seconds: this.seconds, nanoseconds: this.nanoseconds, type: "firestore/timestamp/1.1.0" };
  }
}

describe("sending the year to the PDF worker", () => {
  it("keeps Firestore dates as dates", () => {
    const when = new Date(2026, 3, 17, 10, 0, 0);
    const fy = {
      name: "2026-27",
      fyStart: new FakeTimestamp(new Date(2026, 3, 1).getTime()),
      accounts: [{ transactions: [{ date: new FakeTimestamp(when.getTime()), amount: 5 }] }],
      plain: new Date(2026, 3, 2),
      already: { seconds: when.getTime() / 1000, nanoseconds: 0 },
    };
    const back = reviveFyFromWorker(serializeFyForWorker(fy as never)) as never as typeof fy & Record<string, never>;
    const row = (back.accounts[0].transactions[0] as unknown as { date: Date }).date;
    expect(row).toBeInstanceOf(Date);
    expect(fireDateString(row)).toBe("17-04-26");
    expect(fireDateString(back.fyStart as never)).toBe("01-04-26");
    expect(fireDateString(back.plain as never)).toBe("02-04-26");
    expect(fireDateString(back.already as never)).toBe("17-04-26");
  });
});
