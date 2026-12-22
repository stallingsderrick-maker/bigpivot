"use client";

import { useRouter } from "next/navigation";

function saveRole(r: "BOATER" | "PRO") { document.cookie = `bp_mrole=${r}; path=/; max-age=31536000; samesite=lax`; }

// Demo switch between the boater and mechanic views (real accounts come at launch).
export function RoleChips({ as }: { as: "BOATER" | "PRO" }) {
  const router = useRouter();
  const set = (r: "BOATER" | "PRO") => { saveRole(r); router.refresh(); };
  return (
    <div className="flex items-center gap-1 text-xs">
      <span className="text-slate-500">Try it as:</span>
      {(["BOATER", "PRO"] as const).map((r) => (
        <button key={r} onClick={() => set(r)} aria-pressed={as === r} className={`rounded-full px-2.5 py-1 font-semibold ${as === r ? "bg-navy text-white" : "bg-card text-slate-700 hover:bg-slate-200"}`}>{r === "BOATER" ? "Boater" : "Mechanic"}</button>
      ))}
    </div>
  );
}
