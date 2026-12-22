"use client";

import { useEffect, useState, useTransition } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import Link from "next/link";
import { Camera, CheckCircle2, Flag, Hammer, Landmark, Lock, Megaphone, Phone, Scale, Timer, Wallet } from "lucide-react";
import { approveRelease, flagIssue, publishSpotlight, respondToDispute, submitCompletionProof } from "@/app/actions";
import { usd } from "@/lib/fees";
import type { DemoRole } from "@/lib/constants";

type Props = {
  role: DemoRole;
  escrow: { id: string; status: string; total: number; deposit: number; feePct: number; fee: number; net: number; inspectionEndsAt: string | null; releasedAt: string | null; releaseReason: string | null; createdAt: string; payoutNote?: string };
  job: { title: string; zip: string; buyer: string; buyerEmail: string };
  contractor: { name: string; owner: string; phone: string; email: string } | null;
  proof: { before: string; after: string; note: string; at: string } | null;
  dispute: { id: string; reason: string; buyerEvidence: string; contractorEvidence: string; status: string; resolution: string | null; summary: string } | null;
  splits: { contractorId: string; name: string; percent: number; amount: number }[];
};

// Resize an uploaded photo in the browser and stamp the capture time (keeps uploads small).
async function toStampedJpeg(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const stamp = new Date().toLocaleString();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, c.height - 30, c.width, 30);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 15px Arial";
  ctx.fillText(`Big Pivot · ${stamp}`, 10, c.height - 10);
  return c.toDataURL("image/jpeg", 0.8);
}

export function EscrowFlow({ role, escrow, job, contractor, proof, dispute, splits }: Props) {
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [note, setNote] = useState("");
  const [flagOpen, setFlagOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reply, setReply] = useState("");
  const [spot, setSpot] = useState({ title: job.title, hood: "" });
  const [stars, setStars] = useState(5);
  const [review, setReview] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => { const r = await fn(); setMsg(r.ok ? ok : r.error ?? "Failed"); });
  const left = escrow.inspectionEndsAt ? Math.max(0, new Date(escrow.inspectionEndsAt).getTime() - now) : 0;
  const d = Math.floor(left / 86_400_000), h = Math.floor((left % 86_400_000) / 3_600_000), m = Math.floor((left % 3_600_000) / 60_000), s = Math.floor((left % 60_000) / 1000);
  const isBuyer = role === "BUYER_MUNICIPAL";
  const isContractor = role === "CONTRACTOR";

  const steps = [
    { k: "FUNDED", t: "Deposit funded", d: `${usd(escrow.total)} secured via Stripe Connect`, i: Wallet },
    { k: "PROOF", t: "Photo proof uploaded", d: "Timestamped before/after photos", i: Camera },
    { k: "INSPECT", t: "Inspection window", d: "Buyer approves or flags an issue", i: Timer },
    { k: "RELEASED", t: "Payout released", d: `${usd(escrow.net)} to contractor`, i: Landmark },
  ];
  const stage = escrow.status === "FUNDED" ? 1 : escrow.status === "PROOF_SUBMITTED" ? 2 : escrow.status === "DISPUTED" ? 2 : 4;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="text-xs font-semibold uppercase text-slate-500">Escrow · {job.buyer} · ZIP {job.zip}</div>
      <h1 className="section-title mt-1">{job.title}</h1>

      <Explainer title="How this payment works">The buyer&apos;s money is already locked in escrow. The contractor uploads before/after photos, then the buyer has a few days to inspect. If nobody flags a problem, the contractor is paid automatically. If there is a problem, the money freezes until it&apos;s sorted out fairly.</Explainer>
      <ol className="mt-6 grid gap-3 sm:grid-cols-4">
        {steps.map((st, i) => {
          const done = i < stage || escrow.status === "RELEASED";
          const current = i === stage && escrow.status !== "RELEASED";
          return (
            <li key={st.k} className={`rounded-xl border p-3 ${done ? "border-emerald-200 bg-emerald-50" : current ? "border-brand bg-blue-50" : "border-slate-200 bg-white"}`}>
              <st.i className={`h-5 w-5 ${done ? "text-emerald-600" : current ? "text-brand" : "text-slate-400"}`} />
              <div className="mt-1 text-sm font-bold text-slate-900">{st.t}</div>
              <div className="text-xs text-slate-600">{st.d}</div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {escrow.status === "PROOF_SUBMITTED" && (
            <div className="rounded-2xl border-2 border-gold-bright bg-amber-50/50 p-5">
              <div className="flex items-center gap-2 font-bold text-navy"><Timer className="h-5 w-5 text-gold" /> Inspection countdown</div>
              <div className="mt-2 font-mono text-4xl font-extrabold text-slate-900">{d}d {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</div>
              <p className="mt-1 text-sm text-slate-600">If no issue is flagged before the timer ends, payment releases automatically — no phone calls needed.</p>
              {isBuyer && !flagOpen && (
                <>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm"><span className="font-semibold text-slate-700">Rate the work:</span>
                    {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} stars`} className={`text-2xl ${n <= stars ? "text-gold-bright" : "text-slate-300"}`}>★</button>)}
                  </div>
                  <input className="input" placeholder="Short review (shown on the contractor's spotlight if 4★+)" value={review} onChange={(e) => setReview(e.target.value)} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button disabled={busy} onClick={() => run(() => approveRelease(escrow.id, stars, review), stars >= 4 ? "Approved — payout released and a Detroit Project Spotlight was published." : "Approved — payout released.")} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Approve & release now</button>
                  <button onClick={() => setFlagOpen(true)} className="btn-secondary text-red-600"><Flag className="h-4 w-4" /> Flag issue / hold payout</button>
                </div>
                </>
              )}
              {isBuyer && flagOpen && (
                <div className="mt-4 space-y-2">
                  <input className="input" placeholder="What's wrong? (e.g. two downspouts still drain on the walkway)" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <textarea className="input" rows={2} placeholder="Evidence: dates, photos taken, what you expected" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
                  <div className="flex gap-2">
                    <button disabled={busy} onClick={() => run(() => flagIssue(escrow.id, reason, evidence), "Payout frozen. Both sides have been asked for evidence; Big Pivot gets a summary automatically.")} className="btn-primary bg-red-600 hover:bg-red-700">Freeze payout</button>
                    <button onClick={() => setFlagOpen(false)} className="btn-secondary">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {escrow.status === "FUNDED" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 font-bold text-navy"><Hammer className="h-5 w-5" /> Work in progress</div>
              {isContractor ? (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-slate-600">When the work is done, upload a before and an after photo. The inspection countdown starts automatically.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[{ l: "Before photo", v: before, set: setBefore }, { l: "After photo", v: after, set: setAfter }].map((x) => (
                      <label key={x.l} className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-card p-3 text-sm text-slate-600">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {x.v ? <img src={x.v} alt={x.l} className="h-32 w-full rounded-lg object-cover" /> : <><Camera className="h-6 w-6" /> {x.l}</>}
                        <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) x.set(await toStampedJpeg(f)); }} />
                      </label>
                    ))}
                  </div>
                  <input className="input" placeholder="Completion note (permits closed, warranty, etc.)" value={note} onChange={(e) => setNote(e.target.value)} />
                  <button disabled={busy || !before || !after} onClick={() => run(() => submitCompletionProof(escrow.id, before, after, note), "Proof uploaded — the buyer was notified and the countdown started.")} className="btn-primary">Submit completion proof</button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-600">Waiting for the contractor to upload completion photos. You&apos;ll get a notification the moment they do.</p>
              )}
            </div>
          )}

          {dispute && (
            <div className="rounded-2xl border border-red-200 bg-white p-5">
              <div className="flex items-center gap-2 font-bold text-red-700"><Scale className="h-5 w-5" /> {dispute.status === "RESOLVED" ? `Dispute resolved (${dispute.resolution?.toLowerCase()})` : "Payout frozen — dispute in progress"}</div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-lg bg-card p-3"><div className="label">Buyer</div><p>{dispute.reason}</p><p className="mt-1 text-xs text-slate-600">{dispute.buyerEvidence || "—"}</p></div>
                <div className="rounded-lg bg-card p-3"><div className="label">Contractor</div><p className="text-xs text-slate-600">{dispute.contractorEvidence || "Waiting for response"}</p></div>
              </div>
              {dispute.status === "EVIDENCE_REQUESTED" && ((isContractor && !dispute.contractorEvidence) || (isBuyer && !dispute.buyerEvidence)) && (
                <div className="mt-3 space-y-2">
                  <textarea className="input" rows={2} placeholder="Your side, with dates and what you did" value={reply} onChange={(e) => setReply(e.target.value)} />
                  <button disabled={busy || !reply} onClick={() => run(() => respondToDispute(dispute.id, reply), "Response saved. Ops gets a summary and decides — no phone tag.")} className="btn-primary">Submit response</button>
                </div>
              )}
              {dispute.status === "READY_FOR_REVIEW" && <p className="mt-3 text-sm text-slate-600">Both sides are in. Big Pivot Ops is reviewing the summary and will decide.</p>}
            </div>
          )}

          {proof && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="font-bold text-navy">Completion photos <span className="text-xs font-normal text-slate-500">uploaded {new Date(proof.at).toLocaleString()}</span></div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <figure><img src={proof.before} alt="Before" className="h-44 w-full rounded-lg object-cover" /><figcaption className="mt-1 text-xs text-slate-500">Before</figcaption></figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <figure><img src={proof.after} alt="After" className="h-44 w-full rounded-lg object-cover" /><figcaption className="mt-1 text-xs text-slate-500">After</figcaption></figure>
              </div>
              {proof.note && <p className="mt-2 text-sm text-slate-600">{proof.note}</p>}
            </div>
          )}

          {escrow.status === "RELEASED" && isContractor && proof && (
            <div className="rounded-2xl border-2 border-brand bg-blue-50 p-5">
              <div className="flex items-center gap-2 font-bold text-navy"><Megaphone className="h-5 w-5" /> Turn this job into free marketing</div>
              <p className="mt-1 text-sm text-slate-600">Publish a Detroit Project Spotlight with your before/after photos and share it on LinkedIn, Facebook or Instagram.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input className="input" value={spot.title} onChange={(e) => setSpot({ ...spot, title: e.target.value })} />
                <input className="input" placeholder="Neighborhood (e.g. Corktown)" value={spot.hood} onChange={(e) => setSpot({ ...spot, hood: e.target.value })} />
              </div>
              <button disabled={busy} onClick={() => run(() => publishSpotlight(escrow.id, spot.title, spot.hood), "Published! See it on the Showcase.")} className="btn-primary mt-3">Publish spotlight</button>
            </div>
          )}
          {msg && <p className="rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">{msg}</p>}
        </div>

        <aside className="space-y-4">
          <div className="card p-5 text-sm">
            <h3 className="font-bold text-navy">Money</h3>
            <dl className="mt-3 space-y-1.5">
              <div className="flex justify-between"><dt className="text-slate-600">Contract</dt><dd className="font-semibold">{usd(escrow.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Mobilization deposit</dt><dd>{usd(escrow.deposit)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Platform fee ({escrow.feePct}%)</dt><dd>−{usd(escrow.fee)}</dd></div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-navy"><dt>Net payout</dt><dd>{usd(escrow.net)}</dd></div>
            </dl>
            {splits.length > 0 && (
              <div className="mt-3 border-t border-slate-200 pt-3">
                <div className="label">Teaming split payouts</div>
                {splits.map((s) => <div key={s.contractorId} className="flex justify-between text-xs"><span>{s.name} ({s.percent}%)</span><span className="font-semibold">{usd(s.amount)}</span></div>)}
                <div className="flex justify-between text-xs"><span>Prime GC</span><span className="font-semibold">{usd(escrow.net - splits.reduce((a, b) => a + b.amount, 0))}</span></div>
              </div>
            )}
            <div className="mt-3 rounded-lg bg-white p-2 text-xs text-slate-600">Status: <b>{escrow.status.replace("_", " ").toLowerCase()}</b>{escrow.releaseReason && ` · ${escrow.releaseReason.replace(/_/g, " ").toLowerCase()}`}{escrow.payoutNote && <div className="mt-1">Payout: {escrow.payoutNote}</div>}</div>
          </div>
          <div className="card p-5 text-sm">
            <h3 className="flex items-center gap-2 font-bold text-navy"><Phone className="h-4 w-4" /> Contacts (unlocked by deposit)</h3>
            {contractor && <p className="mt-2"><b>{contractor.name}</b><br />{contractor.owner}<br />{contractor.phone}<br />{contractor.email}</p>}
            <p className="mt-2"><b>{job.buyer}</b><br />{job.buyerEmail}</p>
            <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Lock className="h-3 w-3" /> Before a deposit, contact details are masked so jobs stay protected by escrow.</p>
          </div>
          <Link href={isBuyer ? "/buyer" : isContractor ? "/contractor" : "/admin"} className="btn-secondary w-full">Back to dashboard</Link>
        </aside>
      </div>
    </div>
  );
}
