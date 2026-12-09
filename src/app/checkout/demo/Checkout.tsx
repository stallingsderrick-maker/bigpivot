"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Hammer, Landmark, Lock, ShieldCheck, Timer, Wallet } from "lucide-react";
import { fundEscrowPreview } from "@/app/actions";
import { feeBreakdown, usd, type FeeSettings } from "@/lib/fees";

export function Checkout({ initialAmount, title, fees }: { initialAmount: number; title: string; fees: FeeSettings }) {
  const LARGE_CONTRACT_THRESHOLD = fees.threshold;
  const INSPECTION_HOLD_DAYS = fees.inspectionDays;
  const [amount, setAmount] = useState(initialAmount);
  const [depositPct, setDepositPct] = useState(30);
  const [method, setMethod] = useState<"ach" | "card">("ach");
  const [funded, setFunded] = useState(false);
  const [pending, start] = useTransition();
  const fb = feeBreakdown(amount, depositPct, fees);
  const alt = feeBreakdown(amount >= LARGE_CONTRACT_THRESHOLD ? LARGE_CONTRACT_THRESHOLD - 200 : LARGE_CONTRACT_THRESHOLD * 2.4, 30, fees);

  const timeline = [
    { i: Wallet, t: "Buyer funds escrow", d: `${usd(amount)} held by Stripe Connect` },
    { i: Hammer, t: "Deposit released", d: `${depositPct}% mobilization (${usd(fb.deposit)}) on start` },
    { i: CheckCircle2, t: "Work marked complete", d: "Contractor submits closeout & photos" },
    { i: Timer, t: `${INSPECTION_HOLD_DAYS}-day inspection hold`, d: "Buyer inspects; disputes pause release" },
    { i: Landmark, t: "Payout released", d: `${usd(fb.net)} net to contractor` },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Lock className="h-3.5 w-3.5" /> Stripe Connect Escrow · Demo preview (no real charges)</div>
      <h1 className="section-title mt-1">Escrow Checkout</h1>
      <p className="text-slate-600">{title}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <label className="label">Contract amount</label>
            <div className="flex items-center gap-3">
              <input type="range" min={500} max={250000} step={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="flex-1 accent-brand" />
              <input type="number" className="input w-36" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {[2100, 4150, 5000, 44800, 104500].map((v) => (
                <button key={v} onClick={() => setAmount(v)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${amount === v ? "border-brand bg-blue-50 text-navy" : "border-slate-300 text-slate-600"}`}>{usd(v)}</button>
              ))}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { pct: fees.standardFeePct, t: "Standard", d: `Jobs under ${usd(LARGE_CONTRACT_THRESHOLD)}` },
                { pct: fees.largeFeePct, t: "Large Commercial / Gov", d: `Contracts ${usd(LARGE_CONTRACT_THRESHOLD)}+` },
              ].map((x) => (
                <div key={x.pct} className={`rounded-xl border-2 p-4 transition ${fb.pct === x.pct ? "border-brand bg-blue-50" : "border-slate-200 opacity-60"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-3xl font-extrabold text-navy">{x.pct}%</span>
                    {fb.pct === x.pct && <span className="badge-gold">Applied</span>}
                  </div>
                  <div className="mt-1 font-semibold text-slate-900">{x.t}</div>
                  <div className="text-xs text-slate-500">{x.d}</div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">For comparison: a {usd(alt.total)} job would pay {alt.pct}% ({usd(alt.fee)}).</p>

            <div className="mt-6">
              <label className="label">Mobilization deposit: {depositPct}%</label>
              <input type="range" min={0} max={50} step={5} value={depositPct} onChange={(e) => setDepositPct(Number(e.target.value))} className="w-full accent-brand" />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-card p-6">
            <h2 className="font-bold text-navy">How funds move</h2>
            <ol className="mt-4 space-y-4">
              {timeline.map((s, i) => (
                <li key={s.t} className="flex gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${i === 3 ? "bg-gold-bright text-slate-900" : "bg-navy text-white"}`}><s.i className="h-4 w-4" /></span>
                  <div><div className="font-semibold text-slate-900">{s.t}</div><div className="text-sm text-slate-600">{s.d}</div></div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-blue-900/5 lg:sticky lg:top-24">
          {funded ? (
            <div className="py-6 text-center">
              <ShieldCheck className="mx-auto h-16 w-16 text-emerald-500" />
              <h2 className="mt-3 text-xl font-bold text-navy">Escrow funded</h2>
              <p className="mt-1 text-sm text-slate-600">{usd(amount)} is protected. Payout releases {INSPECTION_HOLD_DAYS} days after completion unless a dispute is raised.</p>
              <Link href="/admin" className="btn-primary mt-5">View in Admin</Link>
            </div>
          ) : (
            <>
              <h2 className="font-bold text-navy">Summary</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-slate-600">Contract total (buyer pays)</dt><dd className="font-semibold">{usd(fb.total)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-600">Mobilization deposit ({depositPct}%)</dt><dd>{usd(fb.deposit)}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-600">Platform fee ({fb.pct}%)</dt><dd className="text-red-600">−{usd(fb.fee)}</dd></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy"><dt>Contractor net payout</dt><dd>{usd(fb.net)}</dd></div>
              </dl>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-xs font-medium text-slate-700">
                <Timer className="h-4 w-4 shrink-0 text-gold" /> {INSPECTION_HOLD_DAYS}-day post-completion inspection hold before release
              </div>
              <div className="mt-5">
                <span className="label">Payment method</span>
                <div className="grid grid-cols-2 gap-2">
                  {[{ k: "ach" as const, l: "ACH / Bank", i: Landmark }, { k: "card" as const, l: "Card", i: CreditCard }].map((m) => (
                    <button key={m.k} onClick={() => setMethod(m.k)} className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 text-sm font-semibold ${method === m.k ? "border-brand bg-blue-50 text-navy" : "border-slate-200 text-slate-600"}`}>
                      <m.i className="h-4 w-4" /> {m.l}
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-lg border border-slate-200 bg-card p-3 font-mono text-sm text-slate-500">
                  {method === "ach" ? "Linked via Stripe Financial Connections ····6789" : "4242 4242 4242 4242 · 12/29"}
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Routing/account numbers are tokenized by Stripe and never stored or exposed by Big Pivot.</p>
              </div>
              <button disabled={pending || amount <= 0} onClick={() => start(async () => { const r = await fundEscrowPreview({ total: amount, depositPct }); if (r.ok) setFunded(true); })} className="btn-primary mt-5 w-full py-3 text-base">
                <Lock className="h-4 w-4" /> {pending ? "Funding…" : `Fund Escrow ${usd(amount)}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
