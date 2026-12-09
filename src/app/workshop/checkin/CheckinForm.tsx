"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, QrCode, Sparkles } from "lucide-react";
import { workshopCheckin } from "@/app/actions";

export function CheckinForm() {
  const [f, setF] = useState({ email: "", name: "", company: "" });
  const [needs, setNeeds] = useState(false);
  const [res, setRes] = useState<{ name: string; code: string; walkIn: boolean } | null>(null);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();

  if (res) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
        <h1 className="mt-3 text-2xl font-extrabold text-navy">You&apos;re checked in, {res.name.split(" ")[0]}!</h1>
        <p className="mt-2 text-slate-600">Your free 60-day Big Pivot trial is active.</p>
        <div className="mx-auto mt-5 rounded-2xl border-2 border-gold-bright bg-amber-50 p-5">
          <div className="text-xs font-bold uppercase text-slate-500">Your trial code</div>
          <div className="mt-1 font-mono text-4xl font-extrabold text-gold">{res.code}</div>
        </div>
        <Link href={`/contractor/onboarding?promo=${res.code}`} className="btn-primary mt-6 w-full py-3"><Sparkles className="h-4 w-4" /> Finish verification & start bidding</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="text-center">
        <QrCode className="mx-auto h-12 w-12 text-brand" />
        <h1 className="mt-2 text-2xl font-extrabold text-navy">Big Pivot Workshop Check-In</h1>
        <p className="mt-1 text-sm text-slate-600">Check in and get 60 days of Big Pivot free.</p>
      </div>
      <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await workshopCheckin(f); if (r.ok) setRes(r); else { setErr(r.error); if ("needsDetails" in r && r.needsDetails) setNeeds(true); } }); }}>
        <input required type="email" inputMode="email" autoComplete="email" className="input py-3 text-base" placeholder="Email you registered with" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        {needs && (
          <>
            <input required className="input py-3 text-base" placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <input className="input py-3 text-base" placeholder="Company (optional)" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
          </>
        )}
        {err && <p className="text-sm text-amber-700">{err}</p>}
        <button disabled={busy} className="btn-primary w-full py-3 text-base">{busy ? "Checking in…" : needs ? "Register & check in" : "Check in"}</button>
      </form>
    </div>
  );
}
