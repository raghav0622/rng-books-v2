"use client";

import { useFYDataOnce } from "@/core/api";
import { useEffect } from "react";

export default function LayoutProvider({
  children,
  id,
}: {
  children: React.ReactNode;
  id: string;
}) {
  const data = useFYDataOnce(id);

  useEffect(() => {
    console.log(data);
  }, [data]);

  return <>{children}</>;
}
