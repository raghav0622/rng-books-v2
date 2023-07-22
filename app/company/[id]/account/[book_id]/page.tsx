"use client";
import { useParams } from "next/navigation";
import React from "react";

const DashobardAccount = React.lazy(
  () => import("@/core/pages/DashobardAccount")
);

export default function AccountPage() {
  const { book_id } = useParams();
  return <DashobardAccount book_id={book_id} />;
}
