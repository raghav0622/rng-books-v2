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
  return JSON.stringify(fy, (_key, value) => {
    if (
      value &&
      typeof value === "object" &&
      typeof (value as { toDate?: unknown }).toDate === "function"
    ) {
      return (value as { toDate: () => Date }).toDate().toISOString();
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    return value;
  });
}

export function reviveFyFromWorker(
  payload: string
): FY & { company: Company } {
  return reviveValue(JSON.parse(payload)) as FY & { company: Company };
}
