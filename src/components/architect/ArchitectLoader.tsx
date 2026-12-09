"use client";

import dynamic from "next/dynamic";

// Loaded on demand so the Architect's code is only downloaded when Derrick is signed in —
// it never ships in the JavaScript other visitors (or Regina) receive.
const ArchitectDrawer = dynamic(() => import("./ArchitectDrawer").then((m) => m.ArchitectDrawer), { ssr: false });

export function ArchitectLoader({ badge }: { badge: number }) {
  return <ArchitectDrawer badge={badge} />;
}
