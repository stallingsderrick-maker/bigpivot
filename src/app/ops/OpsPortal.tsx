"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { BadgeCheck, CheckCircle2, ClipboardCheck, FileCheck2, GraduationCap, Inbox, Mail, Scale, Users, XCircle } from "lucide-react";
import { opsIssueTrial, opsMarkReference, opsResendReference, opsToggleCheckIn, overrideLara, resolveDispute, setVerification } from "@/app/actions";
import { usd } from "@/lib/fees";

type Check = { key: string; label: string; pass: boolean };
type Packet = { id: string; legalName: string; dbaName: string | null; entityType: string; trade: string; zip: string; einMasked: string; lara: string; laraVerified: boolean; gl: number; glExpires: string; w9: boolean; bank: boolean; additionalInsured: string; badges: string[]; createdAt: string; refsVerified: number; refsTotal: number; subs: number; checks: Check[] };
type Ref = { id: string; contact: string; company: string; contractor: string; project: string; verified: boolean; rating: number | null; comment: string | null; claimed: boolean; token: string };
type Disp = { id: string; job: string; buyer: string; contractor: string; amount: number; reason: string; buyerEvidence: string; contractorEvidence: string; summary: string; status: string; resolution: string | null; escrowId: string; photos: { before: string; after: string } | null; createdAt: string };
type Att = { id: string; name: string; email: string; company: string; tier: string; code: string | null; checkedIn: boolean };
type Note = { id: string; title: string; body: string; link: string | null; at: string; read: boolean };

export function OpsPortal({ viewer, packets, references, disputes, workshop, inbox }: { viewer: string; packets: Packet[]; references: Ref[]; disputes: Disp[]; workshop: Att[]; inbox: Note[] }) {
  const openDisputes = disputes.filter((d) => d.status !== "RESOLVED");
  const [tab, setTab] = useState<"packets" | "refs" | "disputes" | "workshop" | "inbox">("packets");
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const act = (fn: () => Promise<unknown>) => start(async () => { const r = (await fn()) as { error?: string } | undefined; setMsg(r?.error ?? ""); });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="section-title">Vendor & Workshop Command Portal</h1>
          <p className="text-slate-600">Welcome, {viewer}. Compliance reviews, reference checks, disputes and workshop attendees — all in one place.</p>
        </div>
        {busy && <span className="text-sm text-slate-500">Saving…</span>}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[
          { l: "Packets to review", v: packets.length, i: FileCheck2 },
          { l: "References pending", v: references.filter((r) => !r.verified).length, i: Users },
          { l: "Open disputes", v: openDisputes.length, i: Scale },
          { l: "Workshop checked in", v: `${workshop.filter((w) => w.checkedIn).length}/${workshop.length}`, i: GraduationCap },
        ].map((k) => (
          <div key={k.l} className="card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500"><k.i className="h-4 w-4 text-brand" /> {k.l}</div>
            <div className="mt-1 text-2xl font-extrabold text-navy">{k.v}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-1 border-b border-slate-200">
        {[
          { k: "packets" as const, l: `Compliance Packets (${packets.length})`, i: ClipboardCheck },
          { k: "refs" as const, l: "Reference Checks", i: Users },
          { k: "disputes" as const, l: `Disputes (${openDisputes.length})`, i: Scale },
          { k: "workshop" as const, l: "Workshop Attendees", i: GraduationCap },
          { k: "inbox" as const, l: `Inbox (${inbox.filter((n) => !n.read).length})`, i: Inbox },
        ].map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === t.k ? "border-brand text-navy" : "border-transparent text-slate-500"}`}>
            <t.i className="h-4 w-4" /> {t.l}
          </button>
        ))}
      </div>
      {msg && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700">{msg}</p>}

      {tab === "packets" && (
        <div className="mt-6 space-y-4">
          {packets.length === 0 && <div className="card p-8 text-center text-slate-500">All caught up — no packets waiting.</div>}
          {packets.map((p) => {
            const pass = p.checks.filter((c) => c.pass).length;
            const all = pass === p.checks.length;
            return (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{p.legalName}{p.dbaName && <span className="text-sm font-normal text-slate-500"> · DBA {p.dbaName}</span>}</h3>
                    <p className="text-sm text-slate-500">{p.entityType.replace("_", " ")} · {p.trade} · {p.zip} · submitted {new Date(p.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${all ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{pass}/{p.checks.length} gate checks</span>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <Doc title="W-9 (Rev. 3-2024)" ok={p.w9} lines={[`EIN on file: ${p.einMasked}`, p.w9 ? "Current revision received" : "Missing or outdated revision"]} />
                  <Doc title="ACORD 25 — General Liability" ok={p.gl >= 1_000_000 && new Date(p.glExpires) > new Date()} lines={[`${usd(p.gl)} per occurrence`, `Expires ${new Date(p.glExpires).toLocaleDateString()}`, p.additionalInsured ? `Addl insured: ${p.additionalInsured}` : "No additional insured listed"]} />
                  <Doc title="Michigan LARA license" ok={p.laraVerified} lines={[p.lara || "No license number", p.laraVerified ? "Verified active" : "Not verified yet"]} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <span className={p.bank ? "badge-blue" : "rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700"}>Bank name {p.bank ? "matches" : "does not match"}</span>
                  <span className="badge-blue">{p.refsVerified}/{p.refsTotal} references verified</span>
                  {p.subs > 0 && <span className="badge-blue">{p.subs} sub COIs</span>}
                  {p.badges.map((b) => <span key={b} className="badge-gold">{b}</span>)}
                </div>
                <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                  {p.checks.map((c) => (
                    <div key={c.key} className={`flex items-start gap-1.5 rounded-md px-2 py-1.5 text-xs ${c.pass ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
                      {c.pass ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />} {c.label}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={busy || !all} onClick={() => act(() => setVerification(p.id, "VERIFIED"))} className="btn-primary" title={all ? "" : "Fails the No Jack Legs gate"}><BadgeCheck className="h-4 w-4" /> Approve & publish</button>
                  <button disabled={busy} onClick={() => act(() => setVerification(p.id, "REJECTED"))} className="btn-secondary text-red-600"><XCircle className="h-4 w-4" /> Send back</button>
                  {!p.laraVerified && p.lara && <button disabled={busy} onClick={() => act(() => overrideLara(p.id))} className="btn-secondary">I checked LARA manually ✓</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "refs" && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">For contractor</th><th className="px-4 py-3">Project</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th></tr></thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {references.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3"><div className="font-semibold text-slate-900">{r.contact}</div><div className="text-xs text-slate-500">{r.company}</div></td>
                  <td className="px-4 py-3 text-slate-700">{r.contractor}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{r.project}{r.comment && <div className="mt-1 italic">&ldquo;{r.comment}&rdquo;</div>}</td>
                  <td className="px-4 py-3">
                    {r.verified ? <span className="badge-gold">Verified{r.rating ? ` · ${r.rating}★` : ""}</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Waiting</span>}
                    {r.claimed && <div className="mt-1 text-xs font-semibold text-emerald-700">Became a buyer</div>}
                  </td>
                  <td className="space-x-1 whitespace-nowrap px-4 py-3 text-right">
                    {!r.verified && <button disabled={busy} onClick={() => act(() => opsResendReference(r.id))} className="btn-secondary px-2 py-1 text-xs"><Mail className="h-3.5 w-3.5" /> Resend</button>}
                    <button disabled={busy} onClick={() => act(() => opsMarkReference(r.id, !r.verified))} className="btn-secondary px-2 py-1 text-xs">{r.verified ? "Undo" : "Verified by phone"}</button>
                    <Link href={`/verify-reference/${r.token}`} className="text-xs text-brand underline">link</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "disputes" && (
        <div className="mt-6 space-y-4">
          {disputes.length === 0 && <div className="card p-8 text-center text-slate-500">No disputes.</div>}
          {disputes.map((d) => (
            <div key={d.id} className={`rounded-xl border bg-white p-5 ${d.status === "READY_FOR_REVIEW" ? "border-gold-bright ring-2 ring-gold-bright/30" : "border-slate-200"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900">{d.job}</h3>
                  <p className="text-sm text-slate-500">{d.buyer} vs. {d.contractor} · {usd(d.amount)} frozen · opened {new Date(d.createdAt).toLocaleDateString()}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${d.status === "RESOLVED" ? "bg-emerald-100 text-emerald-700" : d.status === "READY_FOR_REVIEW" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-700"}`}>
                  {d.status === "RESOLVED" ? `Resolved: ${d.resolution?.toLowerCase()}` : d.status === "READY_FOR_REVIEW" ? "Ready for your decision" : "Collecting evidence (automatic)"}
                </span>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded-lg bg-card p-3 text-sm"><div className="label">Buyer says</div><p className="text-slate-800">{d.reason}</p><p className="mt-1 text-xs text-slate-600">{d.buyerEvidence || "No evidence yet."}</p></div>
                <div className="rounded-lg bg-card p-3 text-sm"><div className="label">Contractor says</div><p className="text-xs text-slate-600">{d.contractorEvidence || "Waiting for response (72-hour window)."}</p></div>
              </div>
              {d.photos && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.photos.before} alt="Before" className="h-32 w-full rounded-lg object-cover" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.photos.after} alt="After" className="h-32 w-full rounded-lg object-cover" />
                </div>
              )}
              {d.summary && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-blue-50 p-3 font-sans text-xs text-slate-700">{d.summary}</pre>}
              {d.status !== "RESOLVED" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "RELEASE"))} className="btn-primary">Release to contractor</button>
                  <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "SPLIT"))} className="btn-gold">Split 50/50</button>
                  <button disabled={busy} onClick={() => act(() => resolveDispute(d.id, "REFUND"))} className="btn-secondary text-red-600">Refund buyer</button>
                  <Link href={`/escrow/${d.escrowId}`} className="btn-secondary">Open job</Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "workshop" && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Attendee</th><th className="px-4 py-3">Tier</th><th className="px-4 py-3">Trial code</th><th className="px-4 py-3">Check-in</th></tr></thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {workshop.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3"><div className="font-semibold text-slate-900">{w.name}</div><div className="text-xs text-slate-500">{w.company} · {w.email}</div></td>
                  <td className="px-4 py-3"><span className="badge-blue">{w.tier}</span></td>
                  <td className="px-4 py-3">{w.code ? <span className="badge-gold font-mono">{w.code}</span> : <button disabled={busy} onClick={() => act(() => opsIssueTrial(w.id))} className="btn-secondary px-2 py-1 text-xs">Issue BIGPIVOT60</button>}</td>
                  <td className="px-4 py-3"><button disabled={busy} onClick={() => act(() => opsToggleCheckIn(w.id))} className={w.checkedIn ? "btn-gold px-3 py-1 text-xs" : "btn-secondary px-3 py-1 text-xs"}>{w.checkedIn ? "✓ Checked in" : "Check in"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "inbox" && (
        <ul className="mt-6 space-y-2">
          {inbox.length === 0 && <li className="card p-6 text-center text-slate-500">Nothing yet.</li>}
          {inbox.map((n) => (
            <li key={n.id} className={`card p-4 ${n.read ? "" : "border-l-4 border-l-brand"}`}>
              <div className="flex justify-between gap-2"><span className="font-semibold text-slate-900">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</span><span className="text-xs text-slate-400">{new Date(n.at).toLocaleString()}</span></div>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Doc({ title, ok, lines }: { title: string; ok: boolean; lines: string[] }) {
  return (
    <div className={`rounded-lg border p-3 ${ok ? "border-emerald-200 bg-emerald-50/60" : "border-red-200 bg-red-50/60"}`}>
      <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">{ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-red-600" />} {title}</div>
      <ul className="mt-1 space-y-0.5 text-xs text-slate-600">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </div>
  );
}
