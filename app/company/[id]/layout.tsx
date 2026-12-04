"use client";

import CompanyLayout from "./CompanyLayout";

export default function CompanyLayoutPage({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CompanyLayout>{children}</CompanyLayout>;
}
