"use client";

import { fireDate } from "@/schema-utils";
import { useEffect } from "react";
import { useCompanyWatch, useFYWatch } from "../state";
import { notifyState, setBadge, setReminders, useNotifySettings } from "./notify";
import { monthlyReminders } from "./reminders";

/** Keeps the open company's repeating entries as reminders. Reads nothing extra. */
export function MonthlyReminders() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const { monthly } = useNotifySettings();
  const allowed = notifyState() === "on";

  useEffect(() => {
    const now = new Date();
    // An old year open for reading says nothing about this month.
    if (!monthly || !allowed || fy.locked || now < fireDate(fy.fyStart) || now > fireDate(fy.fyEnd)) return;
    const names = new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book.name]));
    const { reminders, due } = monthlyReminders({
      items: company.recurring ?? [],
      posted: fy.transactionIds,
      nameOf: (id) => names.get(id),
      company,
      fyId: fy.id,
      fyStart: fireDate(fy.fyStart),
      fyEnd: fireDate(fy.fyEnd),
      now,
    });
    void setReminders(`monthly-${company.id}`, reminders);
    setBadge(due);
  }, [allowed, company, fy, monthly]);

  return null;
}
