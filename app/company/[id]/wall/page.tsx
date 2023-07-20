"use client";

import React from "react";

const WallPage = React.lazy(() => import("@/core/pages/WallPage"));

export default function CapitalPage() {
  return <WallPage />;
}
