"use client";

import { Download } from "lucide-react";
import { useModule, Loading } from "./useModule";
import { usd } from "@/lib/fees";

type RadarItem = { severity: string; category: string; title: string; detail: string; action?: string; link?: string };

export function RadarModule() {
  const { data } = useModule<{ items: RadarItem[] }>("radar");
  if (!data) return <Loading />;
  if (!data.items.length) return <p className="text-sm text-slate-500">All clear — nothing needs attention.</p>;
  return (
    <ul className="space-y-2">
      {data.items.map((i, k) => (
        <li key={k} className={`rounded-lg border-l-4 bg-card p-2.5 text-sm ${i.severity === "high" ? "border-red-500" : i.severity === "medium" ? "border-amber-500" : i.category === "Workflow" ? "border-violet-400" : "border-blue-400"}`}>
          <div className="text-[10px] font-semibold uppercase text-slate-400">{i.category === "Workflow" ? "Shadow workflow insight" : i.category}</div>
          <div className="font-semibold text-slate-900">{i.link ? <a href={i.link} className="hover:underline">{i.title}</a> : i.title}</div>
          <div className="text-xs text-slate-600">{i.detail}</div>
          {i.action && <div className="mt-1 text-xs font-medium text-brand">→ {i.action}</div>}
        </li>
      ))}
    </ul>
  );
}

type Brief = { updated: string; competitors: { name: string; model: string; gap: string; ourEdge: string }[]; procurement: string[]; ideas: string[] };
export function CompetitorModule() {
  const { data } = useModule<Brief>("competitor");
  if (!data) return <Loading />;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-slate-500">Weekly briefing · curated {data.updated} · verify specifics before acting.</p>
      {data.competitors.map((c) => (
        <div key={c.name} className="rounded-lg bg-card p-3"><b className="text-slate-900">{c.name}</b><div className="text-xs text-slate-600">{c.model} <i>Gap:</i> {c.gap}</div><div className="mt-1 text-xs font-medium text-emerald-700">Our edge: {c.ourEdge}</div></div>
      ))}
      <div><div className="label">City / DHC / HUD / Davis-Bacon watch</div><ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">{data.procurement.map((p) => <li key={p}>{p}</li>)}</ul></div>
      <div><div className="label">Ideas to outpace them</div><ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">{data.ideas.map((p) => <li key={p}>{p}</li>)}</ul></div>
    </div>
  );
}

type Grants = { metrics: Record<string, number>; programs: { name: string; focus: string; keys: string[] }[]; labels: Record<string, { label: string; money?: boolean }>; generatedAt: string };
export function GrantsModule() {
  const { data } = useModule<Grants>("grants");
  if (!data) return <Loading />;
  const fmt = (k: string) => (data.labels[k]?.money ? usd(data.metrics[k]) : String(data.metrics[k]));
  const csv = "data:text/csv;charset=utf-8," + encodeURIComponent(["Metric,Value", ...Object.keys(data.metrics).map((k) => `"${data.labels[k]?.label ?? k}",${data.metrics[k]}`)].join("\n"));
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">Read-only · live from the marketplace · {new Date(data.generatedAt).toLocaleString()}</p>
        <a href={csv} download="big-pivot-grant-impact.csv" className="btn-secondary px-2 py-1 text-xs"><Download className="h-3.5 w-3.5" /> CSV</a>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {["detroitVendors", "localPayouts", "mbe", "wbe", "section3", "workshopAttended"].map((k) => (
          <div key={k} className="rounded-lg bg-card p-2.5"><div className="text-lg font-extrabold text-navy">{fmt(k)}</div><div className="text-[11px] text-slate-500">{data.labels[k].label}</div></div>
        ))}
      </div>
      {data.programs.map((p) => (
        <div key={p.name} className="rounded-lg border border-slate-200 p-3">
          <div className="font-semibold text-slate-900">{p.name}</div><div className="text-xs text-slate-500">{p.focus}</div>
          <table className="mt-2 w-full text-xs"><tbody>{p.keys.map((k) => <tr key={k} className="border-t border-slate-100"><td className="py-1 text-slate-600">{data.labels[k].label}</td><td className="py-1 text-right font-semibold">{fmt(k)}</td></tr>)}</tbody></table>
        </div>
      ))}
      <p className="text-[11px] text-slate-500">These are metrics funders commonly ask for. Confirm each program&apos;s actual reporting requirements before submitting. Demo data is sample data.</p>
    </div>
  );
}

type Health = { ok: boolean; checks: { name: string; ok: boolean; detail: string }[] };
export function WatchdogModule() {
  const { data } = useModule<Health>("watchdog");
  if (!data) return <Loading />;
  return (
    <div className="space-y-2 text-sm">
      <div className={`rounded-lg p-3 font-semibold ${data.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{data.ok ? "✅ All systems normal" : "⚠️ Needs attention — SMS/email alert sent to Derrick"}</div>
      {data.checks.map((c) => <div key={c.name} className="flex items-start justify-between gap-3 rounded-lg bg-card p-2.5 text-xs"><span className="font-semibold text-slate-900">{c.ok ? "✅" : "⚠️"} {c.name}</span><span className="text-right text-slate-600">{c.detail}</span></div>)}
      <a href="/api/health" target="_blank" className="block text-xs text-brand underline">Open /api/health</a>
    </div>
  );
}
