"use client";

import dynamic from "next/dynamic";

const CompanyLayout = dynamic(() => import("./CompanyLayout"), { ssr: false });

export default function CompanyLayoutPage({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CompanyLayout>{children}</CompanyLayout>;
}
