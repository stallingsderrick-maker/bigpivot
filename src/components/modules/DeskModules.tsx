"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { adminMarkComplete, approveRelease, opsMarkReference, opsResendReference, resolveDispute } from "@/app/actions";
import { useModule, Loading } from "./useModule";
import { usd } from "@/lib/fees";

function useAct(reload: () => Promise<void>) {
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const act = (fn: () => Promise<unknown>) => start(async () => { const r = (await fn()) as { error?: string } | undefined; setMsg(r?.error ?? ""); await reload(); });
  return { busy, msg, act };
}

type Disp = { id: string; job: string; buyer: string; contractor: string; amount: number; reason: string; buyerEvidence: string; contractorEvidence: string; summary: string; status: string; resolution: string | null; escrowId: string; photos: { before: string; after: string } | null; createdAt: string };
export function DisputesModule() {
  const { data, reload } = useModule<{ disputes: Disp[] }>("disputes");
  const { busy, msg, act } = useAct(reload);
  if (!data) return <Loading />;
  if (!data.disputes.length) return <p className="text-sm text-slate-500">No disputes.</p>;
  return (
    <div className="space-y-3">
      {msg && <p className="text-xs text-red-600">{msg}</p>}
      {data.disputes.map((d) => (
        <div key={d.id} className={`rounded-xl border bg-white p-4 text-sm ${d.status === "READY_FOR_REVIEW" ? "border-gold-bright" : "border-slate-200"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><b className="text-slate-900">{d.job}</b><div className="text-xs text-slate-500">{d.buyer} vs. {d.contractor} · {usd(d.amount)} frozen</div></div>
            <span className="badge-blue">{d.status === "RESOLVED" ? `resolved: ${d.resolution?.toLowerCase()}` : d.status === "READY_FOR_REVIEW" ? "ready for decision" : "collecting evidence"}</span>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 text-xs">
            <div className="rounded bg-card p-2"><b>Buyer:</b> {d.reason}<div className="text-slate-600">{d.buyerEvidence || "—"}</div></div>
            <div className="rounded bg-card p-2"><b>Contractor:</b> <span className="text-slate-600">{d.contractorEvidence || "waiting (72-hr window)"}</span></div>
          </div>
          {d.photos && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.photos.before} alt="Before" className="h-24 w-full rounded object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.photos.after} alt="After" className="h-24 w-full rounded object-cover" />
            </div>
          )}
          {d.status !== "RESOLVED" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "RELEASE"))} className="btn-primary px-3 py-1.5 text-xs">Release to contractor</button>
              <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "SPLIT"))} className="btn-gold px-3 py-1.5 text-xs">Split 50/50</button>
              <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "REFUND"))} className="btn-secondary px-3 py-1.5 text-xs text-red-600">Refund buyer</button>
              <Link href={`/escrow/${d.escrowId}`} className="btn-secondary px-3 py-1.5 text-xs">Open job</Link>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

type Ref = { id: string; contactName: string; companyName: string; projectSummary: string; verified: boolean; rating: number | null; comment: string | null; claimedBuyer: boolean; verificationToken: string; contractor: { legalName: string } };
export function ReferencesModule() {
  const { data, reload } = useModule<{ refs: Ref[] }>("references");
  const { busy, act } = useAct(reload);
  if (!data) return <Loading />;
  return (
    <ul className="divide-y divide-slate-200 text-sm">
      {data.refs.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span><b className="text-slate-900">{r.contactName}</b> · {r.companyName}<br /><span className="text-xs text-slate-500">for {r.contractor.legalName}{r.verified ? ` · verified${r.rating ? ` ${r.rating}★` : ""}` : " · waiting"}{r.claimedBuyer ? " · became a buyer" : ""}</span></span>
          <span className="flex gap-1">
            {!r.verified && <button disabled={busy} onClick={() => act(() => opsResendReference(r.id))} className="btn-secondary px-2 py-1 text-xs"><Mail className="h-3.5 w-3.5" /> Resend</button>}
            <button disabled={busy} onClick={() => act(() => opsMarkReference(r.id, !r.verified))} className="btn-secondary px-2 py-1 text-xs">{r.verified ? "Undo" : "Verified by phone"}</button>
          </span>
        </li>
      ))}
    </ul>
  );
}

type Esc = { id: string; status: string; totalAmount: number; platformFeePercent: number; platformFeeAmount: number; netPayoutAmount: number; inspectionWindowEndsAt: string | null; job: { title: string } };
export function EscrowModule() {
  const { data, reload } = useModule<{ escrows: Esc[] }>("escrow");
  const { busy, msg, act } = useAct(reload);
  if (!data) return <Loading />;
  return (
    <div className="overflow-x-auto">
      {msg && <p className="text-xs text-red-600">{msg}</p>}
      <table className="w-full min-w-[560px] text-xs">
        <thead className="text-left uppercase text-slate-500"><tr><th className="py-2">Job</th><th>Total</th><th>Fee</th><th>Status</th><th></th></tr></thead>
        <tbody className="divide-y divide-slate-200">
          {data.escrows.map((e) => (
            <tr key={e.id}>
              <td className="py-2"><Link href={`/escrow/${e.id}`} className="font-medium text-slate-900 hover:underline">{e.job.title}</Link></td>
              <td>{usd(e.totalAmount)}</td><td>{e.platformFeePercent}% · {usd(e.platformFeeAmount)}</td>
              <td><span className="badge-blue">{e.status.replace("_", " ").toLowerCase()}</span></td>
              <td className="text-right">
                {e.status === "FUNDED" && <button disabled={busy} onClick={() => act(() => adminMarkComplete(e.id))} className="btn-secondary px-2 py-1 text-[11px]">Start inspection hold</button>}
                {e.status === "PROOF_SUBMITTED" && <button disabled={busy} onClick={() => act(() => approveRelease(e.id))} className="btn-gold px-2 py-1 text-[11px]">Release now</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
