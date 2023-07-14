"use client";

import { useFYDataOnce } from "@/aapi/fy";

export default function LayoutProvider({
  children,
  id,
}: {
  children: React.ReactNode;
  id: string;
}) {
  const data = useFYDataOnce(id);

  console.log(data);

  return <>{children}</>;
}
