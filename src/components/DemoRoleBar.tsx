"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Presentation } from "lucide-react";
import { ROLES, type DemoRole } from "@/lib/constants";
import { setRole } from "@/app/actions";

const HOME: Record<DemoRole, string> = {
  PUBLIC: "/",
  CONTRACTOR: "/bids",
  BUYER_MUNICIPAL: "/buyer/jobs/new",
  ADMIN: "/admin",
};

export function DemoRoleBar({ role }: { role: DemoRole }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-gold-bright">
          <Presentation className="h-4 w-4" /> DEMO MODE · View as:
        </span>
        {ROLES.map((r) => (
          <button
            key={r.key}
            disabled={pending}
            onClick={() =>
              start(async () => {
                await setRole(r.key);
                router.push(HOME[r.key]);
                router.refresh();
              })
            }
            className={`rounded-full px-3 py-1 font-medium transition ${
              role === r.key ? "bg-gold-bright text-slate-900" : "bg-white/10 hover:bg-white/20"
            }`}
          >
            {r.label}
          </button>
        ))}
        {pending && <span className="text-slate-400">switching…</span>}
      </div>
    </div>
  );
}
