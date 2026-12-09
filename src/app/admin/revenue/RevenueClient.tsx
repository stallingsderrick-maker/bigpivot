"use client";

import { useEffect, useState } from "react";
import { DollarSign, PieChart, TrendingUp } from "lucide-react";
import { usd } from "@/lib/fees";

type Stream = { label: string; earned: number; note: string };
type Snap = { streams: Record<string, Stream>; gross: number; last30: number; mrr: number; activeSubs: number; trials: number; pendingFees: number; settings: Record<string, number> };
type Fc = { days: number; streams: Record<string, number>; gross: number; costs: number; net: number; split: { regina51: number; derrick49: number }; payingSubscribersAtEnd: number };

const STREAM_LABEL: Record<string, string> = { subscriptions: "Subscriptions", escrowFees: "Escrow fees", capability: "Capability PDFs", concierge: "Concierge Bid-Ready", factoring: "Factoring referrals" };

export function RevenueClient({ snap, defaults, embedded = false }: { snap: Snap; defaults: Record<string, number>; embedded?: boolean }) {
  const [a, setA] = useState(defaults);
  const [fees, setFees] = useState({ standardFeePct: snap.settings.standardFeePct, largeFeePct: snap.settings.largeFeePct, subscriptionMonthly: snap.settings.subscriptionMonthly });
  const [extra, setExtra] = useState({ contractors: 0, jobs: 0, jobValue: 45000 });
  const [all, setAll] = useState<Fc[]>([]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await fetch("/api/forecast", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: 90, overrides: a, ...fees, extraContractors: extra.contractors, extraJobs: extra.jobs ? [{ count: extra.jobs, avgValue: extra.jobValue }] : [] }),
      });
      if (r.ok) setAll((await r.json()).all);
    }, 250);
    return () => clearTimeout(t);
  }, [a, fees, extra]);

  const slider = (key: string, label: string, min: number, max: number, step = 1, fmt: (n: number) => string = String) => (
    <div key={key}>
      <div className="flex justify-between text-xs"><span className="font-semibold text-slate-600">{label}</span><span className="font-bold text-navy">{fmt(a[key])}</span></div>
      <input type="range" min={min} max={max} step={step} value={a[key]} onChange={(e) => setA({ ...a, [key]: Number(e.target.value) })} className="w-full accent-brand" />
    </div>
  );
  const maxGross = Math.max(1, ...all.map((f) => f.gross));

  return (
    <div className={embedded ? "" : "mx-auto max-w-7xl px-4 py-10"}>
      {!embedded && <h1 className="section-title">Revenue & Cash-Flow Forecaster</h1>}
      <p className="text-sm text-slate-600">Real earned revenue across all streams, plus live 30/90/365-day projections with the 51% Regina / 49% Derrick split.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "Earned to date (gross)", v: usd(snap.gross), s: `Regina ${usd(Math.round(snap.gross * 0.51))} · Derrick ${usd(Math.round(snap.gross * 0.49))}` },
          { l: "Last 30 days", v: usd(snap.last30), s: "fees + orders + MRR" },
          { l: "Subscription MRR", v: usd(snap.mrr), s: `${snap.activeSubs} paying · ${snap.trials} on BIGPIVOT60 trial` },
          { l: "Fees waiting in escrow", v: usd(snap.pendingFees), s: "release after inspection" },
        ].map((k) => (
          <div key={k.l} className="card p-5">
            <div className="text-xs font-semibold uppercase text-slate-500">{k.l}</div>
            <div className="mt-1 text-2xl font-extrabold text-navy">{k.v}</div>
            <div className="text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Stream</th><th className="px-4 py-3">Earned</th><th className="px-4 py-3">Detail</th></tr></thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {Object.entries(snap.streams).map(([k, s]) => (
              <tr key={k}><td className="px-4 py-3 font-medium text-slate-900">{s.label}</td><td className="px-4 py-3 font-bold">{usd(s.earned)}</td><td className="px-4 py-3 text-slate-600">{s.note}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`mt-8 grid gap-6 ${embedded ? "xl:grid-cols-[300px_1fr]" : "lg:grid-cols-[360px_1fr]"}`}>
        <div className="card h-fit space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-bold text-navy"><TrendingUp className="h-5 w-5" /> What-if assumptions</h2>
          {slider("newContractorsPerMonth", "New contractors / month", 0, 60)}
          {slider("trialConversionPct", "Trial → paid conversion", 0, 100, 5, (n) => `${n}%`)}
          {slider("jobsPerMonth", "Escrow jobs / month", 0, 60)}
          {slider("avgJobValue", "Average job value", 1000, 150000, 1000, usd)}
          {slider("largeJobSharePct", "Share of jobs ≥ threshold", 0, 100, 5, (n) => `${n}%`)}
          {slider("eliteSharePct", "Standard jobs won by Municipal Elite pros", 0, 100, 5, (n) => `${n}%`)}
          {slider("capabilityPerMonth", "Capability PDFs / month", 0, 40)}
          {slider("conciergeOrganizedPerMonth", "Concierge (organized) / month", 0, 10)}
          {slider("conciergeDisorganizedPerMonth", "Concierge (disorganized) / month", 0, 10)}
          {slider("factoredVolumePerMonth", "Invoices factored / month", 0, 500000, 5000, usd)}
          <div className="border-t border-slate-200 pt-3">
            <div className="label">One-time scenario</div>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs">Extra contractors<input type="number" className="input mt-1" value={extra.contractors} onChange={(e) => setExtra({ ...extra, contractors: Number(e.target.value) })} /></label>
              <label className="text-xs">Extra jobs<input type="number" className="input mt-1" value={extra.jobs} onChange={(e) => setExtra({ ...extra, jobs: Number(e.target.value) })} /></label>
              <label className="text-xs">Avg value<input type="number" className="input mt-1" value={extra.jobValue} onChange={(e) => setExtra({ ...extra, jobValue: Number(e.target.value) })} /></label>
            </div>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <div className="label">Fee what-ifs (doesn&apos;t change the live site)</div>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs">Std %<input type="number" className="input mt-1" value={fees.standardFeePct} onChange={(e) => setFees({ ...fees, standardFeePct: Number(e.target.value) })} /></label>
              <label className="text-xs">Large %<input type="number" className="input mt-1" value={fees.largeFeePct} onChange={(e) => setFees({ ...fees, largeFeePct: Number(e.target.value) })} /></label>
              <label className="text-xs">Sub $/mo<input type="number" className="input mt-1" value={fees.subscriptionMonthly} onChange={(e) => setFees({ ...fees, subscriptionMonthly: Number(e.target.value) })} /></label>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {all.map((f) => (
              <div key={f.days} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-bold uppercase text-slate-500">Next {f.days} days</div>
                <div className="mt-1 text-3xl font-extrabold text-navy">{usd(f.gross)}</div>
                <div className="text-xs text-slate-500">gross · net {usd(f.net)} after {usd(f.costs)} processing</div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand" style={{ width: `${(f.gross / maxGross) * 100}%` }} /></div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-blue-50 p-2"><div className="text-[10px] font-bold uppercase text-slate-500">Regina 51%</div><div className="font-bold text-navy">{usd(f.split.regina51)}</div></div>
                  <div className="rounded-lg bg-amber-50 p-2"><div className="text-[10px] font-bold uppercase text-slate-500">Derrick 49%</div><div className="font-bold text-gold">{usd(f.split.derrick49)}</div></div>
                </div>
                <div className="mt-3 text-xs text-slate-500">{f.payingSubscribersAtEnd} paying subscribers at end</div>
              </div>
            ))}
          </div>
          {all[1] && (
            <div className="card p-5">
              <h3 className="flex items-center gap-2 font-bold text-navy"><PieChart className="h-5 w-5" /> 90-day mix by stream</h3>
              <div className="mt-4 space-y-2">
                {Object.entries(all[1].streams).map(([k, v]) => (
                  <div key={k}>
                    <div className="flex justify-between text-sm"><span className="text-slate-700">{STREAM_LABEL[k] ?? k}</span><span className="font-semibold">{usd(v)}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-gold-bright" style={{ width: `${(v / Math.max(1, all[1].gross)) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
              <p className="mt-4 flex items-center gap-1 text-xs text-slate-500"><DollarSign className="h-3.5 w-3.5" /> Assumptions are editable estimates. New contractors start paying after the 60-day BIGPIVOT60 trial.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
