"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Presentation } from "lucide-react";
import { DEMO_ROLES, type DemoRole } from "@/lib/constants";
import { logout, setRole } from "@/app/actions";

const HOME: Record<string, string> = { PUBLIC: "/", CONTRACTOR: "/contractor", BUYER_MUNICIPAL: "/buyer" };

export function DemoRoleBar({ role, signedInAs }: { role: DemoRole; signedInAs?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const privileged = role === "SUPER_ADMIN" || role === "OPS_DIRECTOR";
  return (
    <div className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-gold-bright">
          <Presentation className="h-4 w-4" /> DEMO MODE · View as:
        </span>
        {DEMO_ROLES.map((r) => (
          <button
            key={r.key}
            disabled={pending}
            onClick={() => start(async () => { await setRole(r.key); router.push(HOME[r.key]); router.refresh(); })}
            className={`rounded-full px-3 py-1 font-medium transition ${role === r.key ? "bg-gold-bright text-slate-900" : "bg-white/10 hover:bg-white/20"}`}
          >
            {r.label}
          </button>
        ))}
        {privileged ? (
          <>
            <span className="mx-1 h-4 w-px bg-white/20" />
            <span className="rounded-full bg-gold-bright px-3 py-1 font-semibold text-slate-900">
              Signed in: {signedInAs}
            </span>
            <button onClick={() => start(() => logout())} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 hover:bg-white/20">
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </>
        ) : null}
        {pending && <span className="text-slate-400">switching…</span>}
      </div>
    </div>
  );
}
