"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, ClipboardCheck, Lock } from "lucide-react";
import { purchaseBidReady } from "@/app/actions";
import { PRICING, usd } from "@/lib/fees";

export function BidReadyCheckout({ contractorId, name, missing, live, paid }: { contractorId: string; name: string; missing: string[]; live: boolean; paid?: boolean }) {
  const [kind, setKind] = useState<"ORGANIZED" | "DISORGANIZED">(missing.length > 2 ? "DISORGANIZED" : "ORGANIZED");
  const [done, setDone] = useState(!!paid);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  if (done) return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
      <h1 className="mt-3 text-2xl font-extrabold text-navy">You&apos;re in good hands</h1>
      <p className="mt-2 text-slate-600">We&apos;ll organize your packet and get {name} bid-ready. Watch your texts for an upload link.</p>
    </div>
  );
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <span className="badge-gold"><ClipboardCheck className="h-3.5 w-3.5" /> Concierge Bid-Ready</span>
      <h1 className="section-title mt-2">Let us finish your paperwork</h1>
      <p className="text-slate-600">{name}{missing.length ? ` is missing: ${missing.join("; ")}.` : " — we'll keep everything current for you."}</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[
          { k: "ORGANIZED" as const, t: "Organized", p: PRICING.conciergeOrganized, d: "You have most documents; we assemble, check and submit them." },
          { k: "DISORGANIZED" as const, t: "Start-from-scratch", p: PRICING.conciergeDisorganized, d: "We chase down W-9, insurance, LARA and bank letters for you." },
        ].map((o) => (
          <button key={o.k} onClick={() => setKind(o.k)} className={`rounded-xl border-2 p-4 text-left ${kind === o.k ? "border-brand bg-blue-50" : "border-slate-200"}`}>
            <div className="font-bold text-slate-900">{o.t}</div><div className="text-2xl font-extrabold text-navy">{usd(o.p)}</div><div className="mt-1 text-xs text-slate-600">{o.d}</div>
          </button>
        ))}
      </div>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <button disabled={busy} onClick={() => start(async () => { const r = await purchaseBidReady(contractorId, kind); if (r.ok && "checkoutUrl" in r && r.checkoutUrl) window.location.href = r.checkoutUrl; else if (r.ok) setDone(true); else setErr(r.error ?? "Failed"); })} className="btn-primary mt-6 w-full py-3 text-base"><Lock className="h-4 w-4" /> Pay {usd(kind === "ORGANIZED" ? PRICING.conciergeOrganized : PRICING.conciergeDisorganized)}{live ? "" : " (demo checkout)"}</button>
      <p className="mt-2 text-center text-xs text-slate-500">{live ? "Secure checkout by Stripe." : "Demo payment — no card is charged."}</p>
    </div>
  );
}
