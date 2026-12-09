"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ClipboardList, DollarSign, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { createJob, type JobInput } from "@/app/actions";
import { BADGES, TRADES } from "@/lib/constants";
import { feeBreakdown, usd } from "@/lib/fees";

const STEPS = [
  { t: "Trade", i: Wrench },
  { t: "Scope", i: ClipboardList },
  { t: "Budget & Timeline", i: DollarSign },
  { t: "Compliance", i: ShieldCheck },
  { t: "Review", i: CheckCircle2 },
];

const INIT: JobInput = { title: "", description: "", tradeCategory: "", zipCode: "", budgetMin: 10000, budgetMax: 25000, timeline: "", requiresBond: false, requiresPrevailingWage: false, preferredBadges: [] };
const DEMO: JobInput = {
  title: "DHC Senior Building Roof Drain & Flashing Repair", tradeCategory: "Roofing", zipCode: "48207",
  description: "Repair 14 roof drains and re-flash parapet walls at a 9-story senior high-rise. Resident-occupied building; daily cleanup and safety plan required.",
  budgetMin: 28000, budgetMax: 42000, timeline: "Start within 30 days · 3 weeks", requiresBond: true, requiresPrevailingWage: true, preferredBadges: ["HUD Section 3", "Detroit-Based"],
};

export function JobWizard() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<JobInput>(INIT);
  const [res, setRes] = useState<Awaited<ReturnType<typeof createJob>> | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof JobInput>(k: K, v: JobInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const mid = Math.round((f.budgetMin + f.budgetMax) / 2);
  const fees = feeBreakdown(mid);

  if (res?.ok) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
        <h1 className="mt-4 text-3xl font-extrabold text-navy">Your scope is live</h1>
        <p className="mt-2 text-slate-600">Only No Jack Legs–verified {f.tradeCategory} contractors can see and quote this scope. Expect quotes within 48–72 hours.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/bids" className="btn-primary">View on Bid Board</Link>
          <Link href={`/checkout/demo?amount=${mid}&title=${encodeURIComponent(f.title)}&jobId=${res.id}`} className="btn-gold">Preview Escrow Checkout</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">Post a Scope</h1>
          <p className="text-slate-600">Free for municipal, school, property-management and commercial buyers.</p>
        </div>
        <button onClick={() => setF(DEMO)} className="btn-secondary"><Sparkles className="h-4 w-4 text-gold" /> Fill demo scope</button>
      </div>

      <div className="mt-6 flex gap-2">
        {STEPS.map((s, i) => (
          <div key={s.t} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-slate-200"}`} />
            <div className={`mt-1.5 hidden items-center gap-1 text-xs font-semibold sm:flex ${i === step ? "text-navy" : "text-slate-400"}`}><s.i className="h-3.5 w-3.5" />{s.t}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        {step === 0 && (
          <div>
            <h2 className="text-xl font-bold text-navy">What kind of work do you need?</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {TRADES.map((t) => (
                <button key={t} onClick={() => { set("tradeCategory", t); setStep(1); }}
                  className={`flex items-center justify-between rounded-xl border-2 p-4 text-left font-semibold ${f.tradeCategory === t ? "border-brand bg-blue-50 text-navy" : "border-slate-200 text-slate-700 hover:border-brand/50"}`}>
                  {t} {f.tradeCategory === t && <Check className="h-5 w-5 text-brand" />}
                </button>
              ))}
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-navy">Describe the scope</h2>
            <div><label className="label">Project title</label><input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Rec Center Boiler Replacement" /></div>
            <div><label className="label">Scope of work</label><textarea className="input" rows={5} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
            <div><label className="label">Site ZIP</label><input className="input" value={f.zipCode} onChange={(e) => set("zipCode", e.target.value)} placeholder="482xx" /></div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-navy">Budget & timeline</h2>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Budget min ($)</label><input type="number" className="input" value={f.budgetMin} onChange={(e) => set("budgetMin", Number(e.target.value))} /></div>
              <div><label className="label">Budget max ($)</label><input type="number" className="input" value={f.budgetMax} onChange={(e) => set("budgetMax", Number(e.target.value))} /></div>
            </div>
            <div><label className="label">Timeline</label><input className="input" value={f.timeline} onChange={(e) => set("timeline", e.target.value)} placeholder="e.g. Start March · 6 weeks" /></div>
            <div className="rounded-lg bg-card p-4 text-sm">
              At a midpoint of <b>{usd(mid)}</b>, this falls in the <b>{fees.tier}</b> tier: <b className="text-navy">{fees.pct}% platform fee</b>, deducted from the contractor payout. Funds are held in escrow with a 7-day inspection window.
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-navy">Compliance requirements</h2>
            {([["requiresBond", "Performance & payment bond required"], ["requiresPrevailingWage", "Davis-Bacon / prevailing wage applies"]] as const).map(([k, l]) => (
              <label key={k} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-card p-4 text-sm font-medium">
                <input type="checkbox" className="h-4 w-4 accent-brand" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {l}
              </label>
            ))}
            <div>
              <span className="label">Preferred certifications</span>
              <div className="flex flex-wrap gap-2">
                {BADGES.map((b) => {
                  const on = f.preferredBadges.includes(b);
                  return (
                    <button key={b} onClick={() => set("preferredBadges", on ? f.preferredBadges.filter((x) => x !== b) : [...f.preferredBadges, b])}
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-gold bg-amber-50 text-gold" : "border-slate-300 text-slate-600"}`}>{b}</button>
                  );
                })}
              </div>
            </div>
            <p className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4 text-gold" /> Baseline for every bidder: LLC/Corp, LARA license, $1M+ GL, W-9, bank match, Net-30/45.</p>
          </div>
        )}
        {step === 4 && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-navy">Review</h2>
            <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
              {[
                ["Trade", f.tradeCategory], ["Title", f.title], ["ZIP", f.zipCode], ["Budget", `${usd(f.budgetMin)} – ${usd(f.budgetMax)}`], ["Timeline", f.timeline],
                ["Bond", f.requiresBond ? "Required" : "No"], ["Prevailing wage", f.requiresPrevailingWage ? "Yes" : "No"], ["Preferred", f.preferredBadges.join(", ") || "—"],
              ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-2"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v || "—"}</dd></div>)}
            </dl>
            {res && !res.ok && <p className="text-sm text-red-600">{res.error}</p>}
            <button disabled={pending || !f.title || !f.tradeCategory} onClick={() => start(async () => setRes(await createJob(f)))} className="btn-primary w-full py-3">{pending ? "Posting…" : "Publish Scope"}</button>
          </div>
        )}
        <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
          <button disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</button>
          {step < STEPS.length - 1 && <button onClick={() => setStep((s) => s + 1)} className="btn-primary">Continue <ArrowRight className="h-4 w-4" /></button>}
        </div>
      </div>
    </div>
  );
}
