"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { acceptBidAndFund } from "@/app/actions";

export function AcceptQuote({ bidId }: { bidId: string }) {
  const [pct, setPct] = useState(30);
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="input w-auto py-1 text-xs" value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="Deposit percent">
        {[10, 20, 30, 50].map((p) => <option key={p} value={p}>{p}% deposit</option>)}
      </select>
      <button disabled={busy} onClick={() => start(async () => { const r = await acceptBidAndFund(bidId, pct); if (r.ok && "checkoutUrl" in r && r.checkoutUrl) window.location.href = r.checkoutUrl; else if (r.ok && r.escrowId) router.push(`/escrow/${r.escrowId}`); else setErr(r.error ?? "Failed"); })} className="btn-primary px-3 py-1.5 text-xs">
        <Lock className="h-3.5 w-3.5" /> Accept & fund escrow
      </button>
      {err && <span className="text-xs text-red-600">{err}</span>}
    </div>
  );
}
