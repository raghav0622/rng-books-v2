"use client";
import { useParams } from "next/navigation";
import React from "react";

const LedgerPage = React.lazy(() => import("@/core/pages/DashboardLedger"));

export default function LedgerDashboardPage() {
  const { book_id } = useParams();
  return <LedgerPage book_id={book_id} />;
}
