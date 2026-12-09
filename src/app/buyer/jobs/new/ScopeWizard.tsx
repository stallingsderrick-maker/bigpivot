"use client";

import { useState, useTransition } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, ClipboardList, DollarSign, Landmark, Loader2, School, Send, ShieldCheck, Sparkles, Home, Wrench } from "lucide-react";
import { createJobFromScope, previewEstimate } from "@/app/actions";
import type { ScopeAnswers } from "@/lib/estimator";
import { TRADES } from "@/lib/constants";
import { usd } from "@/lib/fees";

type Task = { key: string; label: string; unit: string; low: number; high: number };
type Est = Awaited<ReturnType<typeof previewEstimate>>;

const BUILDINGS = [
  { v: "MUNICIPAL" as const, l: "City / municipal facility", i: Landmark },
  { v: "PUBLIC_HOUSING" as const, l: "Public housing (DHC)", i: Building2 },
  { v: "SCHOOL" as const, l: "School campus", i: School },
  { v: "COMMERCIAL" as const, l: "Commercial / property mgmt", i: Building2 },
  { v: "RESIDENTIAL" as const, l: "Residential", i: Home },
];
const FUNDING = [
  { v: "HUD_CAPITAL_FUND" as const, l: "HUD Capital Fund", d: "Public housing capital grants" },
  { v: "FEDERAL_OTHER" as const, l: "Other federal funds", d: "CDBG, ARPA, DOE grants…" },
  { v: "CITY_GENERAL" as const, l: "City / district budget", d: "Local general or bond funds" },
  { v: "PRIVATE" as const, l: "Private funds", d: "Owner / management company" },
];
const STEPS = ["Trade", "Building", "The work", "Funding & timing", "Review & publish"];

type Prefill = { trade: string; taskKey: string; details: string; buildingType?: string };
const BUILDING_KEYS = ["MUNICIPAL", "PUBLIC_HOUSING", "SCHOOL", "COMMERCIAL", "RESIDENTIAL"] as const;

export function ScopeWizard({ tasks, ai, prefill }: { tasks: Record<string, Task[]>; ai: boolean; prefill?: Prefill }) {
  const [step, setStep] = useState(prefill ? 1 : 0);
  const pb = BUILDING_KEYS.find((b) => b === prefill?.buildingType);
  const [a, setA] = useState<ScopeAnswers>(
    prefill
      ? { trade: prefill.trade, buildingType: pb ?? "RESIDENTIAL", zipCode: "", taskKey: tasks[prefill.trade]?.some((t) => t.key === prefill.taskKey) ? prefill.taskKey : tasks[prefill.trade]?.[0]?.key ?? "", quantity: 1, details: prefill.details, fundingSource: "PRIVATE", timeline: "", occupied: false }
      : { trade: "", buildingType: "PUBLIC_HOUSING", zipCode: "", taskKey: "", quantity: 1, details: "", fundingSource: "HUD_CAPITAL_FUND", timeline: "", occupied: true },
  );
  const [est, setEst] = useState<Est | null>(null);
  const [edits, setEdits] = useState({ title: "", description: "", budgetMin: 0, budgetMax: 0 });
  const [done, setDone] = useState<{ id: string; dispatched: number; midpoint: number } | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const set = <K extends keyof ScopeAnswers>(k: K, v: ScopeAnswers[K]) => setA((p) => ({ ...p, [k]: v }));
  const taskList = tasks[a.trade] ?? [];

  const draft = () => start(async () => {
    const e = await previewEstimate(a);
    setEst(e);
    setEdits({ title: e.title, description: e.sow, budgetMin: e.low, budgetMax: e.high });
    setStep(4);
  });

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
        <h1 className="mt-4 text-3xl font-extrabold text-navy">Your scope is live</h1>
        <p className="mt-2 text-slate-600">Sent automatically to <b>{done.dispatched}</b> verified {a.trade} contractor(s) who meet every requirement — by email, SMS and in-app. Quotes land on your dashboard; no calls needed.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/buyer" className="btn-primary">Go to my dashboard</Link>
          <Link href={`/checkout/demo?amount=${done.midpoint}&title=${encodeURIComponent(edits.title)}`} className="btn-gold">Preview escrow checkout</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="section-title">Post a Scope</h1>
      <p className="text-slate-600">Answer 4 quick questions. We draft the Scope of Work, flag Davis-Bacon / Section 3 / bonding rules, estimate Detroit pricing, and send it to qualified trades.</p>
      <Explainer title="You don't need to be an expert">Just pick answers — we&apos;ll write the professional Scope of Work, flag any government rules (like prevailing wages for federal money), and give you a fair Detroit price range. You can edit everything before it goes out.</Explainer>
      <div className="mt-6 flex gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-slate-200"}`} />
            <div className={`mt-1.5 hidden text-xs font-semibold sm:block ${i === step ? "text-navy" : "text-slate-400"}`}>{i + 1}. {s}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        {step === 0 && (
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy"><Wrench className="h-5 w-5" /> What kind of work?</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {TRADES.map((t) => (
                <button key={t} onClick={() => { set("trade", t); set("taskKey", tasks[t]?.[0]?.key ?? ""); setStep(1); }} className={`rounded-xl border-2 p-4 text-left font-semibold ${a.trade === t ? "border-brand bg-blue-50 text-navy" : "border-slate-200 text-slate-700 hover:border-brand/50"}`}>{t}</button>
              ))}
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy"><Building2 className="h-5 w-5" /> Where is it?</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {BUILDINGS.map((b) => (
                <button key={b.v} onClick={() => set("buildingType", b.v)} className={`flex items-center gap-2 rounded-xl border-2 p-3 text-left text-sm font-semibold ${a.buildingType === b.v ? "border-brand bg-blue-50 text-navy" : "border-slate-200 text-slate-700"}`}><b.i className="h-5 w-5 text-brand" /> {b.l}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Site ZIP</label><input className="input" value={a.zipCode} onChange={(e) => set("zipCode", e.target.value)} placeholder="482xx" /></div>
              <label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 bg-card p-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={a.occupied} onChange={(e) => set("occupied", e.target.checked)} /> Building is occupied during work</label>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy"><ClipboardList className="h-5 w-5" /> What needs doing?</h2>
            <div className="grid gap-2">
              {taskList.map((t) => (
                <button key={t.key} onClick={() => set("taskKey", t.key)} className={`flex items-center justify-between rounded-xl border-2 p-3 text-left text-sm ${a.taskKey === t.key ? "border-brand bg-blue-50" : "border-slate-200"}`}>
                  <span className="font-semibold text-slate-900">{t.label}</span>
                  <span className="text-xs text-slate-500">{usd(t.low)}–{usd(t.high)} / {t.unit}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              <div><label className="label">How many? ({taskList.find((t) => t.key === a.taskKey)?.unit ?? "units"})</label><input type="number" min={1} className="input" value={a.quantity} onChange={(e) => set("quantity", Number(e.target.value))} /></div>
              <div><label className="label">Anything else? (optional)</label><input className="input" value={a.details} onChange={(e) => set("details", e.target.value)} placeholder="e.g. 2 sites, after-hours work only" /></div>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy"><DollarSign className="h-5 w-5" /> How is it funded, and when?</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {FUNDING.map((f) => (
                <button key={f.v} onClick={() => set("fundingSource", f.v)} className={`rounded-xl border-2 p-3 text-left ${a.fundingSource === f.v ? "border-brand bg-blue-50" : "border-slate-200"}`}>
                  <div className="text-sm font-semibold text-slate-900">{f.l}</div><div className="text-xs text-slate-500">{f.d}</div>
                </button>
              ))}
            </div>
            <div><label className="label">Timeline</label><input className="input" value={a.timeline} onChange={(e) => set("timeline", e.target.value)} placeholder="e.g. Start in March, finish in 6 weeks" /></div>
            <button disabled={pending} onClick={draft} className="btn-primary w-full py-3">
              {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> {ai ? "Claude is drafting your scope…" : "Drafting your scope…"}</> : <><Sparkles className="h-4 w-4" /> Draft my Scope of Work & estimate</>}
            </button>
          </div>
        )}
        {step === 4 && est && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-navy">Review & publish</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-blue-50 p-3 sm:col-span-2">
                <div className="text-xs font-bold uppercase text-slate-500">Detroit market estimate</div>
                <div className="text-2xl font-extrabold text-navy">{usd(est.low)} – {usd(est.high)}</div>
                <div className="text-xs text-slate-600">{est.quantity} × {usd(est.unitLow)}–{usd(est.unitHigh)} per {est.unit}{est.adjustments.length ? ` · ${est.adjustments.join(" · ")}` : ""}</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 text-xs">
                <div className="mb-1 font-bold uppercase text-slate-500">Requirements detected</div>
                {["davisBacon", "section3", "bond"].map((k) => (
                  <div key={k} className="flex items-center gap-1">{est.requirements[k as keyof typeof est.requirements] ? <ShieldCheck className="h-3.5 w-3.5 text-gold" /> : <span className="h-3.5 w-3.5" />}{k === "davisBacon" ? "Davis-Bacon wages" : k === "section3" ? "HUD Section 3" : "Performance bond"}: <b>{est.requirements[k as keyof typeof est.requirements] ? "Yes" : "No"}</b></div>
                ))}
              </div>
            </div>
            {est.reasons.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">{est.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
            <div><label className="label">Title</label><input className="input" value={edits.title} onChange={(e) => setEdits({ ...edits, title: e.target.value })} /></div>
            <div>
              <label className="label">Scope of Work {est.draftedBy === "claude" ? "(drafted by Claude — edit freely)" : "(drafted from our template — edit freely)"}</label>
              <textarea className="input font-mono text-xs" rows={14} value={edits.description} onChange={(e) => setEdits({ ...edits, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Budget min</label><input type="number" className="input" value={edits.budgetMin} onChange={(e) => setEdits({ ...edits, budgetMin: Number(e.target.value) })} /></div>
              <div><label className="label">Budget max</label><input type="number" className="input" value={edits.budgetMax} onChange={(e) => setEdits({ ...edits, budgetMax: Number(e.target.value) })} /></div>
            </div>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <button disabled={pending} onClick={() => start(async () => { const r = await createJobFromScope(a, edits); if (r.ok) setDone(r); else setErr(r.error); })} className="btn-primary w-full py-3"><Send className="h-4 w-4" /> Publish & auto-dispatch to qualified trades</button>
            <p className="text-xs text-slate-500">Estimates are planning ranges, not quotes. Verify funding-specific requirements with your procurement office.</p>
          </div>
        )}
        <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
          <button disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</button>
          {step > 0 && step < 3 && <button disabled={step === 2 && !a.taskKey} onClick={() => setStep((s) => s + 1)} className="btn-primary">Continue <ArrowRight className="h-4 w-4" /></button>}
        </div>
      </div>
    </div>
  );
}
