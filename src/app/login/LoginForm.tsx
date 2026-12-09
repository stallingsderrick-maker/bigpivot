"use client";

import { useActionState, useState } from "react";
import { KeyRound, ShieldCheck, ClipboardCheck } from "lucide-react";
import { login } from "@/app/actions";

export function LoginForm({ initial, demoHint }: { initial: "SUPER_ADMIN" | "OPS_DIRECTOR"; demoHint: boolean }) {
  const [role, setRole] = useState(initial);
  const [state, action, pending] = useActionState(login, null);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy"><KeyRound className="h-6 w-6 text-gold" /> Team sign-in</h1>
        <p className="mt-1 text-sm text-slate-600">For Big Pivot staff only.</p>
        <form action={action} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              { k: "SUPER_ADMIN" as const, n: "Derrick", t: "Super Admin", i: ShieldCheck },
              { k: "OPS_DIRECTOR" as const, n: "Regina", t: "Ops Director", i: ClipboardCheck },
            ].map((o) => (
              <button type="button" key={o.k} onClick={() => setRole(o.k)} className={`rounded-xl border-2 p-3 text-left ${role === o.k ? "border-brand bg-blue-50" : "border-slate-200"}`}>
                <o.i className="h-5 w-5 text-brand" />
                <div className="mt-1 font-bold text-slate-900">{o.n}</div>
                <div className="text-xs text-slate-500">{o.t}</div>
              </button>
            ))}
          </div>
          <input type="hidden" name="role" value={role} />
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required autoFocus className="input" autoComplete="current-password" />
          </div>
          {state?.error && <p className="text-sm font-medium text-red-600">{state.error}</p>}
          <button disabled={pending} className="btn-primary w-full">{pending ? "Signing in…" : "Sign in"}</button>
        </form>
        {demoHint && (
          <p className="mt-5 rounded-lg bg-amber-50 p-3 text-xs text-slate-700">
            Demo passwords are active: <span className="font-mono font-semibold">derrick-demo</span> / <span className="font-mono font-semibold">regina-demo</span>. Set <span className="font-mono">SUPER_ADMIN_PASSWORD</span>, <span className="font-mono">OPS_DIRECTOR_PASSWORD</span> and <span className="font-mono">SESSION_SECRET</span> before sharing this site.
          </p>
        )}
      </div>
    </div>
  );
}
