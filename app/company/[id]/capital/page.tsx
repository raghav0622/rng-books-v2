"use client";

import React from "react";

const CapitalData = React.lazy(
  () => import("@/core/capital/pages/CapitalData")
);

export default function CapitalPage() {
  return <CapitalData />;
}
