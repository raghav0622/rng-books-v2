"use client";
import { useParams } from "next/navigation";
import React from "react";

const DashboardBook = React.lazy(() => import("@/core/pages/DashobardBook"));

export default function LedgerPage() {
  const { book_id } = useParams();
  return <DashboardBook type="Ledger" book_id={book_id} />;
}
