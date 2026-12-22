"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addChangeOrder, addPart, approveQuote, completeJob, declineQuote, decideChangeOrder, disputeJob, markDone, postQuote, postUpdate, requestSecondOpinion, takeJob, updatePart } from "../../actions";

type Res = { ok: true; id?: string } | { ok: false; error: string };
type Props = { id: string; status: string; isBoater: boolean; isPro: boolean; proUninsured: boolean; total: number; parts: { id: string; part: string; status: string }[]; changes: { id: string; text: string; amount: number }[]; partsOn: boolean; changesOn: boolean };

export function JobActions(p: Props) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState("");
  const [ack, setAck] = useState(false);
  const [q, setQ] = useState({ diagnosis: "", labor: "", parts: "", notes: "" });
  const [part, setPart] = useState({ part: "", shop: "", orderNo: "", amount: "", etaDays: "5" });
  const [chg, setChg] = useState({ text: "", amount: "" });
  const [upd, setUpd] = useState("");
  const [done, setDone] = useState({ fixedIt: true, rating: 5, review: "" });
  const [reason, setReason] = useState("");
  const router = useRouter();
  const run = (fn: () => Promise<Res>, after?: (r: Res) => void) => start(async () => { setErr(""); const r = await fn(); if (!r.ok) setErr(r.error); else { after?.(r); router.refresh(); } });
  const box = "rounded-2xl border border-slate-200 p-4 space-y-2";
  const out: React.ReactNode[] = [];

  if (p.isPro && p.status === "REQUESTED") out.push(<div key="take" className={box}><b className="text-navy">Take this diagnostic</b><button disabled={busy} onClick={() => run(() => takeJob(p.id))} className="btn-primary w-full">I&apos;ll go look</button></div>);
  if (p.isPro && p.status === "DIAG_BOOKED") out.push(
    <form key="quote" className={box} onSubmit={(e) => { e.preventDefault(); run(() => postQuote(p.id, { diagnosis: q.diagnosis, labor: Number(q.labor), parts: Number(q.parts), notes: q.notes })); }}>
      <b className="text-navy">Post diagnosis & quote</b>
      <textarea required className="input text-sm" rows={3} placeholder="What's wrong (photos attached in the app)" value={q.diagnosis} onChange={(e) => setQ({ ...q, diagnosis: e.target.value })} />
      <div className="grid grid-cols-2 gap-2"><input required className="input text-sm" inputMode="numeric" placeholder="Labor $" value={q.labor} onChange={(e) => setQ({ ...q, labor: e.target.value })} /><input className="input text-sm" inputMode="numeric" placeholder="Parts $" value={q.parts} onChange={(e) => setQ({ ...q, parts: e.target.value })} /></div>
      <input className="input text-sm" placeholder="Notes (optional)" value={q.notes} onChange={(e) => setQ({ ...q, notes: e.target.value })} />
      <button disabled={busy} className="btn-primary w-full">Send quote</button>
    </form>);
  if (p.isBoater && p.status === "QUOTED") out.push(
    <div key="approve" className={box}>
      <b className="text-navy">Your decision</b>
      {p.proUninsured && <label className="flex gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand this mechanic has <b>no insurance on file</b>.</label>}
      <button disabled={busy} onClick={() => run(() => approveQuote(p.id, ack))} className="btn-primary w-full">Approve ${p.total.toLocaleString()} — money is held</button>
      <div className="flex gap-2">
        <button disabled={busy} onClick={() => run(() => requestSecondOpinion(p.id), (r) => r.ok && r.id && router.push(`/marine/jobs/${r.id}`))} className="btn-secondary flex-1 text-xs">Get a second opinion</button>
        <button disabled={busy} onClick={() => run(() => declineQuote(p.id))} className="btn-secondary flex-1 text-xs">Decline</button>
      </div>
      <p className="text-[11px] text-slate-500">If you decline, the mechanic keeps the diagnostic fee for their time.</p>
    </div>);
  if (p.isBoater && p.changesOn) for (const c of p.changes) out.push(
    <div key={c.id} className={`${box} border-amber-300 bg-amber-50`}><b className="text-navy">Change order: ${c.amount.toLocaleString()}</b><p className="text-sm">{c.text}</p>
      <div className="flex gap-2"><button disabled={busy} onClick={() => run(() => decideChangeOrder(c.id, true))} className="btn-primary flex-1 text-xs">Approve</button><button disabled={busy} onClick={() => run(() => decideChangeOrder(c.id, false))} className="btn-secondary flex-1 text-xs">Decline</button></div>
    </div>);
  if (p.isPro && p.status === "IN_PROGRESS") {
    if (p.partsOn) out.push(
      <form key="part" className={box} onSubmit={(e) => { e.preventDefault(); run(() => addPart(p.id, { part: part.part, shop: part.shop, orderNo: part.orderNo, amount: Number(part.amount), etaDays: Number(part.etaDays) }), () => setPart({ part: "", shop: "", orderNo: "", amount: "", etaDays: "5" })); }}>
        <b className="text-navy">Order a part</b><p className="text-[11px] text-slate-500">Big Pivot pays the shop directly — you never hold the parts money.</p>
        <input required className="input text-sm" placeholder="Part" value={part.part} onChange={(e) => setPart({ ...part, part: e.target.value })} />
        <input required className="input text-sm" placeholder="Shop" value={part.shop} onChange={(e) => setPart({ ...part, shop: e.target.value })} />
        <div className="grid grid-cols-3 gap-2"><input className="input text-sm" placeholder="Order #" value={part.orderNo} onChange={(e) => setPart({ ...part, orderNo: e.target.value })} /><input required className="input text-sm" inputMode="numeric" placeholder="$" value={part.amount} onChange={(e) => setPart({ ...part, amount: e.target.value })} /><input className="input text-sm" inputMode="numeric" placeholder="Days" value={part.etaDays} onChange={(e) => setPart({ ...part, etaDays: e.target.value })} /></div>
        <button disabled={busy} className="btn-secondary w-full text-sm">Add part order</button>
      </form>);
    for (const pt of p.parts) out.push(
      <div key={pt.id} className={box}><b className="text-sm text-navy">Update: {pt.part}</b>
        <div className="flex flex-wrap gap-1">{["AT_SHOP", "READY", "RECEIVED"].map((s) => <button key={s} disabled={busy} onClick={() => run(() => updatePart(pt.id, s, ""))} className={`rounded-full border px-2.5 py-1 text-xs ${pt.status === s ? "border-brand bg-blue-50 font-semibold" : "border-slate-300"}`}>{s.replace("_", " ").toLowerCase()}</button>)}</div>
      </div>);
    if (p.changesOn) out.push(
      <form key="chg" className={box} onSubmit={(e) => { e.preventDefault(); run(() => addChangeOrder(p.id, chg.text, Number(chg.amount)), () => setChg({ text: "", amount: "" })); }}>
        <b className="text-navy">Found something extra?</b>
        <input required className="input text-sm" placeholder="What and why" value={chg.text} onChange={(e) => setChg({ ...chg, text: e.target.value })} />
        <div className="flex gap-2"><input required className="input text-sm" inputMode="numeric" placeholder="$" value={chg.amount} onChange={(e) => setChg({ ...chg, amount: e.target.value })} /><button disabled={busy} className="btn-secondary whitespace-nowrap text-sm">Ask boater</button></div>
      </form>);
    out.push(<div key="done" className={box}><button disabled={busy} onClick={() => run(() => markDone(p.id))} className="btn-gold w-full">Work is done — ask for approval</button></div>);
  }
  if (p.isBoater && p.status === "AWAITING_APPROVAL") out.push(
    <form key="complete" className={box} onSubmit={(e) => { e.preventDefault(); run(() => completeJob(p.id, done)); }}>
      <b className="text-navy">Approve the work</b>
      <div className="text-sm">Did the fix solve the problem?</div>
      <div className="flex gap-2">{[true, false].map((v) => <button type="button" key={String(v)} onClick={() => setDone({ ...done, fixedIt: v })} className={`flex-1 rounded-lg border px-2 py-1 text-sm ${done.fixedIt === v ? "border-brand bg-blue-50 font-semibold" : "border-slate-300"}`}>{v ? "Yes" : "Not yet"}</button>)}</div>
      <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => setDone({ ...done, rating: n })} className={`text-2xl ${n <= done.rating ? "text-gold-bright" : "text-slate-300"}`} aria-label={`${n} stars`}>★</button>)}</div>
      <input className="input text-sm" placeholder="Short review (optional)" value={done.review} onChange={(e) => setDone({ ...done, review: e.target.value })} />
      <button disabled={busy} className="btn-primary w-full">Approve & release payment</button>
    </form>);
  if (p.isBoater && ["IN_PROGRESS", "AWAITING_APPROVAL"].includes(p.status)) out.push(
    <details key="dispute" className="rounded-2xl border border-slate-200 p-3 text-sm"><summary className="cursor-pointer font-semibold text-red-700">Something wrong? Freeze payment</summary>
      <textarea className="input mt-2 text-sm" rows={2} placeholder="What's wrong" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button disabled={busy} onClick={() => run(() => disputeJob(p.id, reason))} className="btn-secondary mt-2 w-full text-xs">Flag a problem</button>
    </details>);
  if ((p.isBoater || p.isPro) && !["REQUESTED", "COMPLETED", "DECLINED"].includes(p.status)) out.push(
    <form key="upd" className={box} onSubmit={(e) => { e.preventDefault(); run(() => postUpdate(p.id, upd), () => setUpd("")); }}>
      <b className="text-sm text-navy">Message / update</b>
      <div className="flex gap-2"><input className="input text-sm" value={upd} onChange={(e) => setUpd(e.target.value)} placeholder="Type an update…" /><button disabled={busy} className="btn-secondary text-sm">Post</button></div>
    </form>);
  return <div className="space-y-3">{err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}{out}</div>;
}
