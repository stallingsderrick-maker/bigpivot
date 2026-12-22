"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { resumeEscrowCheckout } from "@/app/actions";
import { usd } from "@/lib/fees";
import { Explainer } from "@/components/easy/EasyMode";

export function AwaitingPayment({ escrowId, title, amount, canceled }: { escrowId: string; title: string; amount: number; canceled: boolean }) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <Lock className="mx-auto h-12 w-12 text-brand" />
      <h1 className="mt-3 text-2xl font-extrabold text-navy">Finish the protected payment</h1>
      <p className="mt-2 text-slate-600">{title}</p>
      {canceled && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Checkout was canceled — nothing was charged.</p>}
      <div className="mt-4 text-left"><Explainer title="Why pay now?">Your money is held safely — the contractor only gets paid after the work is done and you&apos;ve had time to inspect it.</Explainer></div>
      <button disabled={busy} onClick={() => start(async () => { const r = await resumeEscrowCheckout(escrowId); if (!r.ok) setErr(r.error); else if ("url" in r && r.url) window.location.href = r.url; else router.refresh(); })} className="btn-primary mt-6 px-6 py-3 text-base">
        Pay {usd(amount)} securely
      </button>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
    </div>
  );
}
