"use client";

import { useMemo, useState, useTransition } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import Link from "next/link";
import { Building2, CalendarClock, CheckCircle2, ExternalLink, FileDown, Gavel, Landmark, Lock, Plus, Send, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { submitQuote } from "@/app/actions";
import { TRADES, type DemoRole } from "@/lib/constants";
import { feeBreakdown, usd, type FeeSettings } from "@/lib/fees";
import type { Tier } from "@/lib/trust";

type Me = { name: string; tier: Tier; isPrime: boolean } | null;
type Sub = { id: string; name: string; trade: string; badges: string[] };
type Digest = { id: string; negotiationId: string; title: string; solicitationType: string; tradeCategory: string; department: string; openDate: string; closeDate: string; sourcePortal: string };
type Job = { id: string; title: string; description: string; tradeCategory: string; zipCode: string; budgetMin: number; budgetMax: number; timeline: string; requiresBond: boolean; requiresPrevailingWage: boolean; preferredBadges: string[]; buyerOrg: string; bidCount: number };

const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function BidBoard({ role, digest, jobs, fees, me, subPool }: { role: DemoRole; digest: Digest[]; jobs: Job[]; fees: FeeSettings; me: Me; subPool: Sub[] }) {
  const [tab, setTab] = useState<"scopes" | "digest">("scopes");
  const [trade, setTrade] = useState("");
  const [active, setActive] = useState<Job | null>(null);
  const [tracked, setTracked] = useState<Set<string>>(new Set());

  const fDigest = useMemo(() => digest.filter((d) => !trade || d.tradeCategory === trade), [digest, trade]);
  const fJobs = useMemo(() => jobs.filter((j) => !trade || j.tradeCategory === trade), [jobs, trade]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="section-title">Bid Board</h1>
          <p className="mt-1 text-slate-600">Live City of Detroit &amp; DHC solicitations plus open scopes posted directly by marketplace buyers.</p>
        </div>
        <select value={trade} onChange={(e) => setTrade(e.target.value)} className="input max-w-xs">
          <option value="">All trades</option>
          {TRADES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>

      <Explainer title="Two kinds of work on this page">
        <b>Open Buyer Scopes</b> are jobs posted right here — click <b>Submit Quote</b>. The <b>City of Detroit / DHC Digest</b> lists official public bids; click <b>Assemble Bid Packet</b> to get a ready-to-submit PDF, then file it on the City or DHC portal. Red dates mean the deadline is close.
      </Explainer>
      {role !== "CONTRACTOR" && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-gold/30 bg-amber-50 p-4 text-sm text-slate-700">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div>
            <b>No Jack Legs gate:</b> only verified contractors can submit quotes. Use the demo bar to switch to <b>Verified Contractor</b>, or{" "}
            <Link href="/contractor/onboarding" className="font-semibold text-brand underline">start verification</Link>.
          </div>
        </div>
      )}

      <div className="mt-6 flex gap-2 border-b border-slate-200">
        {[
          { k: "scopes" as const, l: `Open Buyer Scopes (${fJobs.length})`, i: Building2 },
          { k: "digest" as const, l: `City of Detroit / DHC Digest (${fDigest.length})`, i: Landmark },
        ].map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === t.k ? "border-brand text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>
            <t.i className="h-4 w-4" /> {t.l}
          </button>
        ))}
      </div>

      {tab === "scopes" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {fJobs.map((j) => (
            <div key={j.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{j.buyerOrg}</div>
                  <h3 className="mt-1 text-lg font-bold text-navy">{j.title}</h3>
                </div>
                <span className="badge-blue whitespace-nowrap">{j.tradeCategory}</span>
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-slate-600">{j.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {j.requiresBond && <span className="badge-gold">Bond required</span>}
                {j.requiresPrevailingWage && <span className="badge-gold">Prevailing wage</span>}
                {j.preferredBadges.map((b) => <span key={b} className="badge-blue">Prefers {b}</span>)}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-card p-3 text-xs">
                <div><div className="text-slate-500">Budget</div><div className="font-bold text-slate-900">{usd(j.budgetMin)}–{usd(j.budgetMax)}</div></div>
                <div><div className="text-slate-500">Timeline</div><div className="font-bold text-slate-900">{j.timeline}</div></div>
                <div><div className="text-slate-500">Quotes</div><div className="font-bold text-slate-900">{j.bidCount} submitted</div></div>
              </div>
              <div className="mt-4 flex-1" />
              <div className="flex gap-2">
                <button onClick={() => setActive(j)} className="btn-primary flex-1"><Send className="h-4 w-4" /> Submit Quote</button>
                {role === "CONTRACTOR" && <a href={`/api/bid-packet?target=${encodeURIComponent(j.buyerOrg)}&ref=${encodeURIComponent(j.id.slice(-6).toUpperCase())}&title=${encodeURIComponent(j.title)}`} className="btn-secondary" title="Assemble Bid Packet"><FileDown className="h-4 w-4" /> Packet</a>}
              </div>
            </div>
          ))}
          {fJobs.length === 0 && <p className="text-slate-500">No open scopes for this trade.</p>}
        </div>
      )}

      {tab === "digest" && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-navy text-left text-xs uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">Negotiation ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Trade</th>
                <th className="px-4 py-3">Open</th>
                <th className="px-4 py-3">Close</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {fDigest.map((d) => {
                const left = daysLeft(d.closeDate);
                return (
                  <tr key={d.id} className="hover:bg-card">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-navy">{d.negotiationId}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{d.title}</div>
                      <div className="text-xs text-slate-500">{d.department} · {d.sourcePortal}</div>
                    </td>
                    <td className="px-4 py-3"><span className="badge-blue">{d.solicitationType}</span></td>
                    <td className="px-4 py-3 text-slate-700">{d.tradeCategory}</td>
                    <td className="px-4 py-3 text-slate-600">{fmt(d.openDate)}</td>
                    <td className="px-4 py-3">
                      <div className="text-slate-900">{fmt(d.closeDate)}</div>
                      <div className={`flex items-center gap-1 text-xs font-semibold ${left < 0 ? "text-slate-400" : left <= 5 ? "text-red-600" : "text-emerald-600"}`}>
                        <CalendarClock className="h-3 w-3" /> {left < 0 ? "Closed" : `${left} days left`}
                      </div>
                    </td>
                    <td className="space-y-1 px-4 py-3 text-right">
                      {role === "CONTRACTOR" && <a href={`/api/bid-packet?target=${encodeURIComponent(d.department || "City of Detroit")}&ref=${encodeURIComponent(d.negotiationId)}&title=${encodeURIComponent(d.title)}`} className="btn-primary px-3 py-1.5 text-xs"><FileDown className="h-3.5 w-3.5" /> Assemble Bid Packet</a>}
                      <button
                        onClick={() => setTracked((s) => { const n = new Set(s); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })}
                        className={tracked.has(d.id) ? "btn-gold px-3 py-1.5 text-xs" : "btn-secondary px-3 py-1.5 text-xs"}
                      >
                        {tracked.has(d.id) ? <><CheckCircle2 className="h-3.5 w-3.5" /> Tracking</> : <><Gavel className="h-3.5 w-3.5" /> Intent to Bid</>}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-card px-4 py-3 text-xs text-slate-500">
            <span>Sample rows shown in the format of the City of Detroit daily bid digest. Official responses are submitted through the City / DHC portals.</span>
            <span className="flex items-center gap-1"><ExternalLink className="h-3 w-3" /> Need help? Concierge Bid-Ready from $1,000</span>
          </div>
        </div>
      )}

      {active && <QuoteModal job={active} role={role} fees={fees} me={me} subPool={subPool} onClose={() => setActive(null)} />}
    </div>
  );
}

function QuoteModal({ job, role, fees: feeSettings, me, subPool, onClose }: { job: Job; role: DemoRole; fees: FeeSettings; me: Me; subPool: Sub[]; onClose: () => void }) {
  const [team, setTeam] = useState<{ contractorId: string; splitPercent: number }[]>([]);
  const [amount, setAmount] = useState(String(Math.round((job.budgetMin + job.budgetMax) / 2)));
  const [timeline, setTimeline] = useState("");
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<{ ok: boolean; error?: string; scrubbed?: number } | null>(null);
  const [pending, start] = useTransition();
  const n = Number(amount) || 0;
  const fees = feeBreakdown(n, 30, feeSettings, me?.tier);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500">{job.buyerOrg}</div>
            <h3 className="text-lg font-bold text-navy">{job.title}</h3>
          </div>
          <button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-slate-400" /></button>
        </div>

        {result?.ok ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h4 className="mt-3 text-xl font-bold text-navy">Quote submitted</h4>
            <p className="mt-1 text-sm text-slate-600">{job.buyerOrg} has been notified. Your verified badges, COI and references are attached automatically.{result.scrubbed ? " Contact info in your notes was hidden until the deposit is funded." : ""}</p>
            <button onClick={onClose} className="btn-primary mt-5">Done</button>
          </div>
        ) : role !== "CONTRACTOR" ? (
          <div className="py-6 text-center">
            <Lock className="mx-auto h-12 w-12 text-gold" />
            <h4 className="mt-3 text-lg font-bold text-navy">Verified contractors only</h4>
            <p className="mt-1 text-sm text-slate-600">The No Jack Legs gate blocks unverified bids on municipal scopes. Switch to <b>Verified Contractor</b> in the demo bar to continue.</p>
            <Link href="/contractor/onboarding" className="btn-primary mt-5">Get Verified</Link>
          </div>
        ) : (
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => setResult(await submitQuote({ jobId: job.id, amount: n, timelineEstimate: timeline, notes, team })));
            }}
          >
            <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-gold">
              <ShieldCheck className="h-4 w-4" /> Bidding as {me?.name ?? "verified contractor"} — Verified
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Quote amount ($)</label>
                <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="input" required />
              </div>
              <div>
                <label className="label">Timeline</label>
                <input value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. 8 weeks" className="input" />
              </div>
            </div>
            <div>
              <label className="label">Scope notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Approach, inclusions/exclusions, subs…" className="input" />
            </div>
            {me?.isPrime && (
              <div className="rounded-lg border border-dashed border-brand/40 bg-blue-50/40 p-3">
                <div className="flex items-center justify-between text-sm font-semibold text-navy"><span className="flex items-center gap-1"><Users className="h-4 w-4" /> Team with certified subs (split-bid)</span>
                  <button type="button" onClick={() => setTeam([...team, { contractorId: "", splitPercent: 15 }])} className="text-xs text-brand"><Plus className="inline h-3.5 w-3.5" /> Add sub</button></div>
                {team.map((t, i) => (
                  <div key={i} className="mt-2 flex gap-2">
                    <select className="input py-1 text-xs" value={t.contractorId} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, contractorId: e.target.value } : x)))}>
                      <option value="">Choose a verified sub…</option>
                      {subPool.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.trade}{s.badges.length ? ` · ${s.badges.join("/")}` : ""}</option>)}
                    </select>
                    <input type="number" className="input w-20 py-1 text-xs" value={t.splitPercent} onChange={(e) => setTeam(team.map((x, j) => (j === i ? { ...x, splitPercent: Number(e.target.value) } : x)))} />
                    <span className="self-center text-xs">%</span>
                    <button type="button" onClick={() => setTeam(team.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4 text-slate-400" /></button>
                  </div>
                ))}
                {team.length > 0 && <p className="mt-1 text-xs text-slate-500">Split payouts route automatically from escrow. Sub COIs are tracked in your vault.</p>}
              </div>
            )}
            <p className="text-xs text-slate-500">Phone numbers, emails and links in notes are hidden until the buyer funds the deposit — keeps everyone protected by escrow.</p>
            <div className="rounded-lg border border-slate-200 bg-card p-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-600">Platform fee ({fees.pct}% · {fees.tier})</span><span>−{usd(fees.fee)}</span></div>
              <div className="mt-1 flex justify-between font-bold text-navy"><span>Your net payout (via escrow)</span><span>{usd(fees.net)}</span></div>
              <p className="mt-1 text-xs text-slate-500">Released after a {feeSettings.inspectionDays}-day post-completion inspection hold.</p>
            </div>
            {result?.error && <p className="text-sm text-red-600">{result.error}</p>}
            <button disabled={pending} className="btn-primary w-full">{pending ? "Submitting…" : "Submit Quote"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
