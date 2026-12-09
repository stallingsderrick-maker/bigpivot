"use client";

import { useTransition } from "react";
import { setReginaAccess, setRollout, setSiteFeature } from "@/app/actions";
import { useModule, Loading } from "./useModule";

type Data = { reginaAccess: boolean; siteFeatures: { key: string; label: string; blurb: string; enabled: boolean }[]; modules: { key: string; label: string; blurb: string; enabled: boolean }[] };

// Derrick only: silently publish a back-pocket module onto Regina's /admin view.
export function RolloutsPanel() {
  const { data, reload } = useModule<Data>("rollouts");
  const [busy, start] = useTransition();
  if (!data) return <Loading />;
  return (
    <div className="space-y-2">
      <div className={`rounded-xl border-2 p-3 ${data.reginaAccess ? "border-emerald-400 bg-emerald-50" : "border-gold-bright bg-amber-50"}`}>
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-bold text-slate-900">Regina&apos;s admin access</span>
            <span className="block text-xs text-slate-600">{data.reginaAccess ? "ON — Regina can sign in at /login with her password." : "OFF — only you can sign in. Her login says \"Incorrect password\" until you switch this on."}</span>
          </span>
          <button
            type="button" role="switch" aria-checked={data.reginaAccess} aria-label="Regina's admin access" disabled={busy}
            onClick={() => start(async () => { await setReginaAccess(!data.reginaAccess); await reload(); })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${data.reginaAccess ? "bg-emerald-500" : "bg-slate-300"}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${data.reginaAccess ? "left-6" : "left-1"}`} />
          </button>
        </label>
      </div>
      <div className="pt-2 text-sm font-bold text-navy">Site Features <span className="font-normal text-slate-500">— what the public sees</span></div>
      {data.siteFeatures.map((f) => (
        <label key={f.key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
          <span><span className="block text-sm font-semibold text-slate-900">{f.label}</span><span className="block text-xs text-slate-500">{f.blurb} {f.enabled ? "Visible to everyone." : "Hidden — only you see a preview."}</span></span>
          <button
            type="button" role="switch" aria-checked={f.enabled} aria-label={`Site feature: ${f.label}`} disabled={busy}
            onClick={() => start(async () => { await setSiteFeature(f.key, !f.enabled); await reload(); })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${f.enabled ? "bg-emerald-500" : "bg-slate-300"}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${f.enabled ? "left-6" : "left-1"}`} />
          </button>
        </label>
      ))}
      <div className="pt-2 text-sm font-bold text-navy">Show modules to Regina</div>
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
