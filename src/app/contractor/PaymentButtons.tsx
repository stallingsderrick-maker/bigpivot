"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard } from "lucide-react";
import { startMembership, startPayouts } from "@/app/actions";

export function PaymentButtons({ member, payoutsEnabled, hasAccount, live }: { member: boolean; payoutsEnabled: boolean; hasAccount: boolean; live: boolean }) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        {!member && (
          <button disabled={busy} onClick={() => start(async () => { const r = await startMembership(); if (!r.ok) setErr(r.error); else if ("url" in r && r.url) window.location.href = r.url; else router.refresh(); })} className="btn-primary text-xs">
            <CreditCard className="h-3.5 w-3.5" /> {live ? "Start membership" : "Start membership (demo)"}
          </button>
        )}
        {live && (payoutsEnabled
          ? <span className="badge-blue"><Banknote className="h-3.5 w-3.5" /> Payouts on</span>
          : <button disabled={busy} onClick={() => start(async () => { const r = await startPayouts(); if (r.ok) window.location.href = r.url; else setErr(r.error); })} className="btn-gold text-xs"><Banknote className="h-3.5 w-3.5" /> {hasAccount ? "Finish payout setup" : "Set up payouts"}</button>)}
      </div>
      {live && !payoutsEnabled && <p className="text-xs text-slate-500">Connect your business bank account once (about 2 minutes, through Stripe) so job payments can be sent to you.</p>}
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}
