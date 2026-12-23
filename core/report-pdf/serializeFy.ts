import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";

function reviveValue(value: unknown): unknown {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  if (Array.isArray(value)) {
    return value.map(reviveValue);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
      out[key] = reviveValue(entry);
    });
    return out;
  }
  return value;
}

export function serializeFyForWorker(
  fy: FY & { company: Company }
): string {
  // JSON.stringify runs toJSON before the replacer, and a Firestore Timestamp
  // turns into { seconds, nanoseconds } there. Look at the value as it was.
  return JSON.stringify(fy, function (this: Record<string, unknown>, key, value) {
    const raw = this[key] as unknown;
    if (raw instanceof Date) {
      return Number.isNaN(raw.getTime()) ? null : raw.toISOString();
    }
    if (raw && typeof raw === "object" && typeof (raw as { toDate?: unknown }).toDate === "function") {
      return (raw as { toDate: () => Date }).toDate().toISOString();
    }
    if (
      value &&
      typeof value === "object" &&
      typeof (value as { seconds?: unknown }).seconds === "number" &&
      typeof (value as { nanoseconds?: unknown }).nanoseconds === "number" &&
      Object.keys(value).every((k) => k === "seconds" || k === "nanoseconds" || k === "type")
    ) {
      const { seconds, nanoseconds } = value as { seconds: number; nanoseconds: number };
      return new Date(seconds * 1000 + Math.floor(nanoseconds / 1e6)).toISOString();
    }
    return value;
  });
}

export function reviveFyFromWorker(
  payload: string
): FY & { company: Company } {
  return reviveValue(JSON.parse(payload)) as FY & { company: Company };
}
