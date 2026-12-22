"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Anchor, ExternalLink, MessageSquare } from "lucide-react";
import { setMarineFeature } from "@/app/marine/actions";
import { Explainer } from "@/components/easy/EasyMode";

export type MarineAdminProps = {
  features: { key: string; label: string; blurb: string; phase: number; enabled: boolean }[];
  stats: { label: string; value: number | string }[];
  messages: { id: string; to: string; channel: string; body: string; status: string; at: string }[];
};

const Switch = ({ on, label, onClick, disabled }: { on: boolean; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick}
    className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-emerald-500" : "bg-slate-300"}`}>
    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-6" : "left-1"}`} />
  </button>
);

export function MarineAdmin({ features, stats, messages }: MarineAdminProps) {
  const [busy, start] = useTransition();
  const router = useRouter();
  const flip = (key: string, on: boolean) => start(async () => { await setMarineFeature(key, on); router.refresh(); });
  const setPhase = (phase: number, on: boolean) => start(async () => { for (const f of features.filter((x) => x.phase === phase)) await setMarineFeature(f.key, on); router.refresh(); });
  const master = features.find((f) => f.key === "public")!;
  return (
    <div className="space-y-6">
      <Explainer title="Your marine app switches">Every marine feature is already built. Turn each one on when it makes sense — boaters only see what&apos;s switched on. You always see everything (with a &ldquo;preview&rdquo; note) so you can try features before turning them on.</Explainer>
      <section className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4 ${master.enabled ? "border-emerald-400 bg-emerald-50" : "border-gold-bright bg-amber-50"}`}>
        <div className="flex items-center gap-3"><Anchor className="h-8 w-8 rounded-lg bg-navy p-1.5 text-gold-bright" /><div><b className="block text-navy">{master.label}</b><span className="text-sm text-slate-600">{master.blurb}</span></div></div>
        <div className="flex items-center gap-3"><a href="/marine" target="_blank" className="btn-secondary text-sm"><ExternalLink className="h-4 w-4" /> Open the marine app</a><Switch on={master.enabled} label={master.label} disabled={busy} onClick={() => flip("public", !master.enabled)} /></div>
      </section>
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">{stats.map((s) => <div key={s.label} className="rounded-xl bg-card p-3"><div className="text-xl font-extrabold text-navy">{s.value}</div><div className="text-xs text-slate-500">{s.label}</div></div>)}</section>
      {[1, 2].map((phase) => (
        <section key={phase}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy">{phase === 1 ? "Phase 1 — repairs & trust" : "Phase 2 — community & trips"}</h2>
            <div className="flex gap-2 text-xs"><button disabled={busy} onClick={() => setPhase(phase, true)} className="btn-secondary px-3 py-1 text-xs">Turn all on</button><button disabled={busy} onClick={() => setPhase(phase, false)} className="btn-secondary px-3 py-1 text-xs">Turn all off</button></div>
          </div>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {features.filter((f) => f.phase === phase).map((f) => (
              <label key={f.key} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span><span className="block text-sm font-semibold text-slate-900">{f.label}</span><span className="block text-xs text-slate-500">{f.blurb}</span></span>
                <Switch on={f.enabled} label={`Marine feature: ${f.label}`} disabled={busy} onClick={() => flip(f.key, !f.enabled)} />
              </label>
            ))}
          </div>
        </section>
      ))}
      <section>
        <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><MessageSquare className="h-5 w-5 text-brand" /> Texts & emails the marine app sent</h2>
        <p className="text-xs text-slate-500">Simulated until a text/email service is connected — this is exactly what would go out.</p>
        <ul className="mt-2 max-h-96 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
          {messages.length === 0 && <li className="p-3 text-slate-500">Nothing sent yet.</li>}
          {messages.map((m) => <li key={m.id} className="p-2.5"><div className="text-xs text-slate-500"><span className="badge-blue mr-1">{m.channel}</span>to {m.to} · {new Date(m.at).toLocaleString()}</div><div className="text-slate-800">{m.body}</div></li>)}
        </ul>
      </section>
    </div>
  );
}
