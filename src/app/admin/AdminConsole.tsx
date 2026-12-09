"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, BadgeCheck, CheckCircle2, ClipboardCheck, DollarSign, GraduationCap, History, Network, Settings2, ShieldCheck, Upload, Users, XCircle, Zap } from "lucide-react";
import { adminMarkComplete, approveRelease, importDigest, overrideLara, runAutomationsNow, setVerification, updateSettingDirect } from "@/app/actions";
import { usd } from "@/lib/fees";

type Check = { key: string; label: string; pass: boolean };
type Pending = { id: string; legalName: string; entityType: string; primaryTrade: string; zipCode: string; einMasked: string; laraLicenseNumber: string; laraVerified: boolean; glCoverageAmount: number; createdAt: string; badges: string[]; refCount: number; subCount: number; checks: Check[] };
type Escrow = { id: string; title: string; totalAmount: number; platformFeePercent: number; platformFeeAmount: number; netPayoutAmount: number; status: string; inspectionWindowEndsAt: string | null };
type Props = {
  stats: { verified: number; pending: number; rejected: number; bids: number; refsTotal: number; refsVerified: number; refsClaimed: number };
  pending: Pending[];
  digest: { id: string; negotiationId: string; title: string; solicitationType: string; closeDate: string }[];
  escrows: Escrow[];
  workshops: { id: string; name: string; companyName: string; tier: string; pricePaid: number; trialCodeIssued: string | null }[];
  coiAlerts: { id: string; gc: string; sub: string; status: string; expiresAt: string }[];
  auditLog: { id: string; actor: string; action: string; entity: string; detail: string; at: string }[];
  dispatch: { id: string; audience: string; channel: string; title: string; status: string; at: string }[];
  settings: { key: string; label: string; value: number; min: number; max: number }[];
  automation: { ranAt: string; actions: string[] };
  defaultCreds: boolean;
};

const SAMPLE_CSV = `NegotiationID,Title,Type,Trade,OpenDate,CloseDate,Department
26HV0440,Chiller Overhaul — Eastern Market Shed 5,RFQ,HVAC,2026-12-08,2027-01-09,General Services Department
26EL0441,Generator Transfer Switch Replacement — EMS Station 3,RFP,Electrical,2026-12-08,2027-01-15,Detroit Fire Department`;

const STATUS_STYLE: Record<string, string> = {
  PROOF_SUBMITTED: "bg-amber-100 text-amber-700", REFUNDED: "bg-slate-200 text-slate-700",
  FUNDED: "bg-blue-100 text-blue-700", IN_INSPECTION: "bg-amber-100 text-amber-700", RELEASED: "bg-emerald-100 text-emerald-700", DISPUTED: "bg-red-100 text-red-700",
};

export function AdminConsole({ stats, pending, digest, escrows, workshops, coiAlerts, auditLog, dispatch, settings, automation, defaultCreds }: Props) {
  const [tab, setTab] = useState<"queue" | "digest" | "money" | "settings" | "log">("queue");
  const [vals, setVals] = useState<Record<string, number>>(Object.fromEntries(settings.map((x) => [x.key, x.value])));
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const [msg, setMsg] = useState("");
  const [busy, start] = useTransition();

  const gmv = escrows.reduce((s, e) => s + e.totalAmount, 0);
  const fees = escrows.reduce((s, e) => s + e.platformFeeAmount, 0);
  const workshopRev = workshops.reduce((s, w) => s + w.pricePaid, 0);
  const trialConv = workshops.filter((w) => w.trialCodeIssued).length;

  const act = (fn: () => Promise<unknown>) => start(async () => { const r = (await fn()) as { error?: string } | undefined; setMsg(r?.error ?? ""); });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="section-title">Super Admin Command Center</h1>
          <p className="text-slate-600">Everything on autopilot — this is where you watch it. Ask the Co-Pilot (bottom-right) for anything.</p>
        </div>
        <div className="flex items-center gap-2">
          {busy && <span className="text-sm text-slate-500">Saving…</span>}
          <Link href="/admin/revenue" className="btn-secondary"><DollarSign className="h-4 w-4" /> Revenue & Forecast</Link>
          <button disabled={busy} onClick={() => start(async () => { const r = await runAutomationsNow(); setMsg(""); alert(r.actions.length ? r.actions.join("\n") : "Automations ran — nothing needed doing."); })} className="btn-primary"><Zap className="h-4 w-4" /> Run automations now</button>
        </div>
      </div>
      {defaultCreds && <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-slate-700"><b>Demo passwords are active.</b> Before sharing this site, set SUPER_ADMIN_PASSWORD, OPS_DIRECTOR_PASSWORD and SESSION_SECRET (see README → Going live).</p>}
      <p className="mt-3 text-xs text-slate-500">Automation engine last ran {new Date(automation.ranAt).toLocaleString()} · {automation.actions.length} action(s) · runs every 5 minutes on its own.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { i: ShieldCheck, l: "Verified contractors", v: stats.verified, s: `${stats.pending} pending · ${stats.rejected} rejected` },
          { i: DollarSign, l: "Escrow GMV", v: usd(gmv), s: `${usd(fees)} platform fees` },
          { i: Network, l: "Reference loop", v: `${stats.refsVerified}/${stats.refsTotal}`, s: `${stats.refsClaimed} claimed buyer accounts` },
          { i: GraduationCap, l: "Workshop revenue", v: usd(workshopRev), s: `${trialConv}/${workshops.length} activated BIGPIVOT60` },
        ].map((k) => (
          <div key={k.l} className="card p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500"><k.i className="h-4 w-4 text-brand" /> {k.l}</div>
            <div className="mt-2 text-2xl font-extrabold text-navy">{k.v}</div>
            <div className="text-xs text-slate-500">{k.s}</div>
          </div>
        ))}
      </div>

      {coiAlerts.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-800"><AlertTriangle className="h-4 w-4" /> Sub-Tier COI alerts</div>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            {coiAlerts.map((c) => (
              <li key={c.id}><b>{c.sub}</b> (sub of {c.gc}) — <span className={c.status === "EXPIRED" ? "font-semibold text-red-600" : "font-semibold text-amber-700"}>{c.status}</span> {new Date(c.expiresAt).toLocaleDateString()}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex gap-2 border-b border-slate-200">
        {[
          { k: "queue" as const, l: `Verification Queue (${pending.length})`, i: ClipboardCheck },
          { k: "digest" as const, l: "Bid Digest Import", i: Upload },
          { k: "money" as const, l: "Escrow & Workshop", i: DollarSign },
          { k: "settings" as const, l: "Pricing & Settings", i: Settings2 },
          { k: "log" as const, l: "Audit & Message Log", i: History },
        ].map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === t.k ? "border-brand text-navy" : "border-transparent text-slate-500"}`}>
            <t.i className="h-4 w-4" /> {t.l}
          </button>
        ))}
      </div>
      {msg && <p className="mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700">{msg}</p>}

      {tab === "queue" && (
        <div className="mt-6 space-y-4">
          {pending.length === 0 && <div className="card p-8 text-center text-slate-500">Queue is clear. New applicants from /contractor/onboarding appear here.</div>}
          {pending.map((p) => {
            const passCount = p.checks.filter((c) => c.pass).length;
            const allPass = passCount === p.checks.length;
            return (
              <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{p.legalName}</h3>
                    <p className="text-sm text-slate-500">{p.entityType.replace("_", " ")} · {p.primaryTrade} · {p.zipCode} · EIN {p.einMasked} · applied {new Date(p.createdAt).toLocaleDateString()}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      {p.badges.map((b) => <span key={b} className="badge-gold">{b}</span>)}
                      <span className="badge-blue"><Users className="h-3 w-3" /> {p.refCount} refs</span>
                      {p.subCount > 0 && <span className="badge-blue">{p.subCount} sub COIs</span>}
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${allPass ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{passCount}/{p.checks.length} gate checks</span>
                </div>
                <div className="mt-4 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                  {p.checks.map((c) => (
                    <div key={c.key} className={`flex items-start gap-1.5 rounded-md px-2 py-1.5 text-xs ${c.pass ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
                      {c.pass ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />} {c.label}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button disabled={busy || !allPass} onClick={() => act(() => setVerification(p.id, "VERIFIED"))} className="btn-primary" title={allPass ? "" : "Fails the No Jack Legs gate"}>
                    <BadgeCheck className="h-4 w-4" /> Approve & Publish
                  </button>
                  <button disabled={busy} onClick={() => act(() => setVerification(p.id, "REJECTED"))} className="btn-secondary text-red-600"><XCircle className="h-4 w-4" /> Reject</button>
                  {!p.laraVerified && p.laraLicenseNumber && (
                    <button disabled={busy} onClick={() => act(() => overrideLara(p.id))} className="btn-secondary">Mark LARA manually verified</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "digest" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card p-5">
            <h3 className="font-bold text-navy">Import City of Detroit Daily Bid Digest</h3>
            <p className="mt-1 text-sm text-slate-600">Paste CSV rows exported from detroitmi.gov/supplier or the DHC procurement portal. Existing Negotiation IDs are updated.</p>
            <textarea className="input mt-3 font-mono text-xs" rows={8} value={csv} onChange={(e) => setCsv(e.target.value)} />
            <div className="mt-3 flex items-center gap-2">
              <label className="btn-secondary cursor-pointer">
                <Upload className="h-4 w-4" /> Load .csv
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
              </label>
              <button disabled={busy} className="btn-primary" onClick={() => start(async () => { const r = await importDigest(csv); setMsg(""); alert(`Imported ${r.imported} row(s).${r.errors.length ? "\n" + r.errors.join("\n") : ""}`); })}>
                Import Rows
              </button>
            </div>
          </div>
          <div className="card p-5">
            <h3 className="font-bold text-navy">Most recent digest rows</h3>
            <ul className="mt-3 divide-y divide-slate-200 text-sm">
              {digest.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                  <span><span className="font-mono text-xs font-bold text-navy">{d.negotiationId}</span> <span className="badge-blue ml-1">{d.solicitationType}</span><br /><span className="text-slate-700">{d.title}</span></span>
                  <span className="whitespace-nowrap text-xs text-slate-500">closes {new Date(d.closeDate).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "money" && (
        <div className="mt-6 space-y-6">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[800px] text-sm">
              <thead className="bg-navy text-left text-xs uppercase text-white">
                <tr><th className="px-4 py-3">Job</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Fee</th><th className="px-4 py-3">Net payout</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {escrows.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-medium text-slate-900"><Link href={`/escrow/${e.id}`} className="hover:underline">{e.title}</Link></td>
                    <td className="px-4 py-3">{usd(e.totalAmount)}</td>
                    <td className="px-4 py-3">{e.platformFeePercent}% · {usd(e.platformFeeAmount)}</td>
                    <td className="px-4 py-3 font-semibold">{usd(e.netPayoutAmount)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[e.status] ?? ""}`}>{e.status.replace("_", " ")}</span>
                      {e.status === "PROOF_SUBMITTED" && e.inspectionWindowEndsAt && <div className="mt-0.5 text-xs text-slate-500">hold ends {new Date(e.inspectionWindowEndsAt).toLocaleDateString()}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {e.status === "FUNDED" && <button disabled={busy} onClick={() => act(() => adminMarkComplete(e.id))} className="btn-secondary px-3 py-1.5 text-xs">Mark complete → start 7-day hold</button>}
                      {e.status === "PROOF_SUBMITTED" && <button disabled={busy} onClick={() => act(() => approveRelease(e.id))} className="btn-gold px-3 py-1.5 text-xs">Release payout</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card p-5">
            <h3 className="font-bold text-navy">Big Pivot Workshop registrations</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {["POWER", "ELITE", "VIP"].map((t) => {
                const rows = workshops.filter((w) => w.tier === t);
                return (
                  <div key={t} className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs font-bold uppercase text-slate-500">{t}</div>
                    <div className="text-xl font-extrabold text-navy">{rows.length} seats</div>
                    <div className="text-xs text-slate-500">{usd(rows.reduce((s, r) => s + r.pricePaid, 0))}</div>
                  </div>
                );
              })}
            </div>
            <ul className="mt-4 divide-y divide-slate-200 text-sm">
              {workshops.map((w) => (
                <li key={w.id} className="flex justify-between py-2">
                  <span><b>{w.name}</b> · {w.companyName}</span>
                  <span className="text-slate-500">{w.tier} · {usd(w.pricePaid)} {w.trialCodeIssued && <span className="badge-gold ml-1">{w.trialCodeIssued}</span>}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="mt-6 card p-5">
          <h3 className="font-bold text-navy">Live pricing & fee settings</h3>
          <p className="mt-1 text-sm text-slate-600">Changes apply across the whole site instantly (quotes, checkout, escrow). You can also just ask the Co-Pilot.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {settings.map((x) => (
              <div key={x.key} className="rounded-lg border border-slate-200 bg-white p-3">
                <label className="label">{x.label}</label>
                <div className="flex gap-2">
                  <input type="number" className="input" min={x.min} max={x.max} value={vals[x.key]} onChange={(e) => setVals({ ...vals, [x.key]: Number(e.target.value) })} />
                  <button disabled={busy || vals[x.key] === x.value} onClick={() => act(() => updateSettingDirect(x.key, vals[x.key]))} className="btn-primary">Save</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "log" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="card p-5">
            <h3 className="font-bold text-navy">Audit log (everything that happened)</h3>
            <ul className="mt-3 max-h-[520px] divide-y divide-slate-200 overflow-y-auto text-sm">
              {auditLog.map((a) => (
                <li key={a.id} className="py-2">
                  <div className="flex justify-between gap-2"><span className="font-mono text-xs font-semibold text-navy">{a.action}</span><span className="text-xs text-slate-400">{new Date(a.at).toLocaleString()}</span></div>
                  <div className="text-xs text-slate-600">{a.actor}{a.detail !== "{}" ? ` · ${a.detail.slice(0, 140)}` : ""}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-5">
            <h3 className="font-bold text-navy">Email / SMS / in-app dispatch log</h3>
            <p className="text-xs text-slate-500">Email and SMS are simulated until a provider is connected.</p>
            <ul className="mt-3 max-h-[500px] divide-y divide-slate-200 overflow-y-auto text-sm">
              {dispatch.map((n) => (
                <li key={n.id} className="flex items-start justify-between gap-2 py-2">
                  <span><span className="badge-blue mr-1">{n.channel}</span><span className="text-slate-800">{n.title}</span><br /><span className="text-xs text-slate-500">to {n.audience.toLowerCase()} · {n.status.toLowerCase()}</span></span>
                  <span className="whitespace-nowrap text-xs text-slate-400">{new Date(n.at).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
