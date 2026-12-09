"use client";

import { useState, useTransition } from "react";
import { Check, CheckCircle2, Crown } from "lucide-react";
import { registerWorkshop } from "@/app/actions";
import { PRICING, usd } from "@/lib/fees";

const TIERS = [
  { k: "POWER", name: "Power", perks: ["Full-day bid-readiness workshop", "LLC, EIN, W-9 & insurance checklist", "60-day free marketplace trial"] },
  { k: "ELITE", name: "Elite", perks: ["Everything in Power", "Capability Statement PDF included", "City of Detroit supplier portal walkthrough", "Group bid review"], popular: true },
  { k: "VIP", name: "VIP", perks: ["Everything in Elite", "Concierge Bid-Ready intake included", "1:1 compliance session", "Priority verification review"] },
];

export function WorkshopForm() {
  const [tier, setTier] = useState("ELITE");
  const [f, setF] = useState({ name: "", email: "", companyName: "" });
  const [res, setRes] = useState<Awaited<ReturnType<typeof registerWorkshop>> | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="text-center">
        <span className="badge-gold">Detroit · In-person & virtual</span>
        <h1 className="mt-3 text-4xl font-extrabold text-navy">The Big Pivot Workshop</h1>
        <p className="mx-auto mt-2 max-w-2xl text-slate-600">Go from handshake jobs to municipal-grade contracts. Every seat includes code <b className="font-mono text-gold">{PRICING.promoCode}</b> for 60 days free on the marketplace.</p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {TIERS.map((t) => (
          <button key={t.k} onClick={() => setTier(t.k)} className={`relative rounded-2xl border-2 p-6 text-left transition ${tier === t.k ? "border-brand bg-blue-50/50 shadow-lg" : "border-slate-200 bg-white"}`}>
            {t.popular && <span className="absolute -top-3 left-6 rounded-full bg-gold-bright px-3 py-0.5 text-xs font-bold">Most popular</span>}
            <div className="flex items-center gap-2 text-lg font-bold text-navy">{t.k === "VIP" && <Crown className="h-5 w-5 text-gold" />}{t.name}</div>
            <div className="mt-2 text-3xl font-extrabold text-slate-900">{usd(PRICING.workshop[t.k])}</div>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">{t.perks.map((p) => <li key={p} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand" />{p}</li>)}</ul>
          </button>
        ))}
      </div>
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-200 bg-card p-6">
        {res?.ok ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h2 className="mt-2 text-xl font-bold text-navy">You&apos;re registered!</h2>
            <p className="mt-1 text-sm text-slate-600">Your 60-day trial code: <span className="font-mono text-lg font-bold text-gold">{res.code}</span></p>
          </div>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => setRes(await registerWorkshop({ ...f, tier }))); }}>
            <h2 className="font-bold text-navy">Reserve a {TIERS.find((t) => t.k === tier)?.name} seat — {usd(PRICING.workshop[tier])}</h2>
            <input required className="input" placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <input required type="email" className="input" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <input className="input" placeholder="Company" value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} />
            {res && !res.ok && <p className="text-sm text-red-600">{res.error}</p>}
            <button disabled={pending} className="btn-primary w-full">{pending ? "Registering…" : "Register (demo checkout)"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
