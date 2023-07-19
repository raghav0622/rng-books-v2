"use client";
import { useParams } from "next/navigation";
import React from "react";

const BookDashboardPage = React.lazy(
  () => import("@/core/book/page/BookDashboard")
);

export default function BookPage() {
  const { book_id } = useParams();
  return <BookDashboardPage book_id={book_id} />;
}
