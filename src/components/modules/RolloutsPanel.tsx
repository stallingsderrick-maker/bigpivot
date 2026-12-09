"use client";

import { useTransition } from "react";
import { setRollout } from "@/app/actions";
import { useModule, Loading } from "./useModule";

type Data = { modules: { key: string; label: string; blurb: string; enabled: boolean }[] };

// Derrick only: silently publish a back-pocket module onto Regina's /admin view.
export function RolloutsPanel() {
  const { data, reload } = useModule<Data>("rollouts");
  const [busy, start] = useTransition();
  if (!data) return <Loading />;
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">Switch a module ON and it appears on Regina&apos;s Admin Dashboard as a normal section — no announcement, no labels. Switch OFF to hide it again.</p>
      {data.modules.map((m) => (
        <label key={m.key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <span><span className="block text-sm font-semibold text-slate-900">{m.label}</span><span className="block text-xs text-slate-500">{m.blurb}</span></span>
          <button
            type="button" role="switch" aria-checked={m.enabled} aria-label={`Show ${m.label} to Regina`} disabled={busy}
            onClick={() => start(async () => { await setRollout(m.key, !m.enabled); await reload(); })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${m.enabled ? "bg-emerald-500" : "bg-slate-300"}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${m.enabled ? "left-6" : "left-1"}`} />
          </button>
        </label>
      ))}
    </div>
  );
}
