"use client";

import { useState, useTransition } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import Link from "next/link";
import { BadgeCheck, CalendarClock, CheckCircle2, ClipboardCheck, FileCheck2, GraduationCap, Landmark, QrCode, ShieldCheck, Upload, XCircle } from "lucide-react";
import { importDigest, opsIssueTrial, opsToggleCheckIn, overrideLara, setVerification } from "@/app/actions";
import { TierBadge } from "@/components/TierBadge";
import { ModuleView } from "@/components/modules/ModuleView";
import type { ModuleKey } from "@/lib/rollouts";
import type { Tier } from "@/lib/trust";
import { usd } from "@/lib/fees";
import { Blueprint, type BlueprintProps } from "./Blueprint";
import { Map as MapIcon, Settings as SettingsIcon } from "lucide-react";
import dynamic from "next/dynamic";
import type { SettingsProps } from "./AdminSettings";
import type { MarineAdminProps } from "./MarineAdmin";
import { Anchor } from "lucide-react";
const MarineAdmin = dynamic(() => import("./MarineAdmin").then((m) => m.MarineAdmin), { ssr: false });

// Loaded only when Derrick opens Settings (kept out of everyone else's page code).
const AdminSettings = dynamic(() => import("./AdminSettings").then((m) => m.AdminSettings), { ssr: false });

type Check = { key: string; label: string; pass: boolean };
type Packet = { id: string; legalName: string; dbaName: string | null; entityType: string; trade: string; zip: string; einMasked: string; lara: string; laraVerified: boolean; gl: number; glExpires: string; w9: boolean; bank: boolean; additionalInsured: string; badges: string[]; createdAt: string; refsVerified: number; refsTotal: number; subs: number; checks: Check[] };
type Roster = { id: string; name: string; trade: string; zip: string; tier: Tier; score: number; glExpires: string; sub: string; badges: string[] };
type Digest = { id: string; negotiationId: string; title: string; type: string; trade: string; department: string; closeDate: string; isSample: boolean };
type Att = { id: string; name: string; email: string; company: string; tier: string; code: string | null; checkedIn: boolean };

const SAMPLE_CSV = `NegotiationID,Title,Type,Trade,OpenDate,CloseDate,Department
26HV0440,Chiller Overhaul — Eastern Market Shed 5,RFQ,HVAC,2026-12-08,2027-01-09,General Services Department`;

export function AdminDashboard({ name, packets, roster, digest, workshop, qrSvg, checkinUrl, published, blueprint, settings, marine, initialTab }: {
  blueprint: BlueprintProps;
  settings: SettingsProps | null;
  marine: MarineAdminProps | null;
  initialTab?: string;
  name: string; packets: Packet[]; roster: Roster[]; digest: Digest[]; workshop: Att[]; qrSvg: string; checkinUrl: string; published: { key: ModuleKey; label: string }[];
}) {
  const base = [
    { k: "queue", l: `Compliance Queue (${packets.length})`, i: ClipboardCheck },
    { k: "roster", l: `Verified Roster (${roster.length})`, i: ShieldCheck },
    { k: "digest", l: "Bid Digest", i: Landmark },
    { k: "workshop", l: "Workshop", i: GraduationCap },
    { k: "blueprint", l: "Blueprint", i: MapIcon },
    ...(settings ? [{ k: "settings", l: "Settings", i: SettingsIcon }] : []),
    ...(marine ? [{ k: "marine", l: "Marine", i: Anchor }] : []),
  ];
  const tabs = [...base, ...published.map((p) => ({ k: p.key as string, l: p.label, i: FileCheck2 }))];
  const [tab, setTab] = useState(initialTab && tabs.some((t) => t.k === initialTab) ? initialTab : "queue");
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [csv, setCsv] = useState(SAMPLE_CSV);
  const act = (fn: () => Promise<unknown>, ok = "") => start(async () => { const r = (await fn()) as { error?: string } | undefined; setMsg(r?.error ?? ok); });
  const [now] = useState(() => Date.now());
  const daysTo = (iso: string) => Math.ceil((new Date(iso).getTime() - now) / 86_400_000);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10" data-active-tab={tabs.find((t) => t.k === tab)?.l}>
      <h1 className="section-title">Admin Dashboard</h1>
      <p className="text-slate-600">Welcome back, {name}.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => { setTab("blueprint"); document.getElementById("admin-tabs")?.scrollIntoView({ behavior: "smooth" }); }} className="btn-primary"><MapIcon className="h-4 w-4" /> Blueprint — how it all works</button>
        {marine && <button onClick={() => { setTab("marine"); document.getElementById("admin-tabs")?.scrollIntoView({ behavior: "smooth" }); }} className="btn-secondary"><Anchor className="h-4 w-4" /> Marine app & switches</button>}
        {settings && <button onClick={() => { setTab("settings"); document.getElementById("admin-tabs")?.scrollIntoView({ behavior: "smooth" }); }} className="btn-secondary"><SettingsIcon className="h-4 w-4" /> Settings, looks & contractor sign-up link</button>}
      </div>

      <Explainer title="Your admin work in one place">Start with the <b>Compliance Queue</b>: green checks mean a document passed; a contractor can only be approved when every check is green. <b>Verified Roster</b> shows who&apos;s live, <b>Bid Digest</b> holds City/DHC bids, and <b>Workshop</b> has attendees and the check-in QR code.</Explainer>
      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[
          { l: "Packets to review", v: packets.length, i: FileCheck2 },
          { l: "Verified contractors", v: roster.length, i: ShieldCheck },
          { l: "Open City/DHC bids", v: digest.filter((d) => daysTo(d.closeDate) >= 0).length, i: Landmark },
          { l: "Workshop checked in", v: `${workshop.filter((w) => w.checkedIn).length}/${workshop.length}`, i: GraduationCap },
        ].map((k) => (
          <div key={k.l} className="card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500"><k.i className="h-4 w-4 text-brand" /> {k.l}</div>
            <div className="mt-1 text-2xl font-extrabold text-navy">{k.v}</div>
          </div>
        ))}
      </div>

      <div id="admin-tabs" className="mt-8 flex scroll-mt-24 flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === t.k ? "border-brand text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>
            <t.i className="h-4 w-4" /> {t.l}
          </button>
        ))}
      </div>
      {msg && <p className="mt-4 rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-navy">{msg}</p>}

      {tab === "queue" && (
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
                  <button disabled={busy || !all} onClick={() => act(() => setVerification(p.id, "VERIFIED"))} className="btn-primary" title={all ? "" : "Every gate check must pass first"}><BadgeCheck className="h-4 w-4" /> Approve & publish</button>
                  <button disabled={busy} onClick={() => act(() => setVerification(p.id, "REJECTED"))} className="btn-secondary text-red-600"><XCircle className="h-4 w-4" /> Send back</button>
                  {!p.laraVerified && p.lara && <button disabled={busy} onClick={() => act(() => overrideLara(p.id))} className="btn-secondary">I checked LARA manually ✓</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "roster" && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Contractor</th><th className="px-4 py-3">Trade</th><th className="px-4 py-3">Tier</th><th className="px-4 py-3">GL insurance</th><th className="px-4 py-3">Membership</th></tr></thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {roster.map((c) => {
                const d = daysTo(c.glExpires);
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3"><Link href={`/contractors/${c.id}`} className="font-semibold text-slate-900 hover:underline">{c.name}</Link><div className="text-xs text-slate-500">{c.zip} · {c.badges.join(", ")}</div></td>
                    <td className="px-4 py-3 text-slate-700">{c.trade}</td>
                    <td className="px-4 py-3"><TierBadge tier={c.tier} /><div className="text-xs text-slate-500">Trust {c.score}</div></td>
                    <td className="px-4 py-3"><span className={d <= 30 ? "font-semibold text-amber-700" : "text-slate-700"}>{new Date(c.glExpires).toLocaleDateString()}</span>{d <= 30 && <div className="text-xs text-amber-700">{d} days · reminder sent</div>}</td>
                    <td className="px-4 py-3 text-xs"><span className="badge-blue">{c.sub.toLowerCase()}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "digest" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Negotiation ID</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Trade</th><th className="px-4 py-3">Closes</th></tr></thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {digest.map((d) => {
                  const left = daysTo(d.closeDate);
                  return (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-navy">{d.negotiationId}{d.isSample && <div className="font-sans font-normal text-slate-400">sample</div>}</td>
                      <td className="px-4 py-3"><div className="font-medium text-slate-900">{d.title}</div><div className="text-xs text-slate-500">{d.type} · {d.department}</div></td>
                      <td className="px-4 py-3 text-slate-700">{d.trade}</td>
                      <td className="px-4 py-3"><span className={`flex items-center gap-1 text-xs font-semibold ${left < 0 ? "text-slate-400" : left <= 5 ? "text-red-600" : "text-emerald-600"}`}><CalendarClock className="h-3 w-3" />{left < 0 ? "Closed" : `${left} days`}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="card h-fit p-5">
            <h3 className="font-bold text-navy">Import Daily Bid Digest rows</h3>
            <p className="mt-1 text-xs text-slate-600">Paste rows from the City of Detroit or DHC digest. Existing Negotiation IDs are updated.</p>
            <textarea className="input mt-3 font-mono text-xs" rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} />
            <div className="mt-3 flex items-center gap-2">
              <label className="btn-secondary cursor-pointer"><Upload className="h-4 w-4" /> Load .csv<input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} /></label>
              <button disabled={busy} className="btn-primary" onClick={() => start(async () => { const r = await importDigest(csv); setMsg(`Imported ${r.imported} row(s).${r.errors.length ? " " + r.errors.join("; ") : ""}`); })}>Import rows</button>
            </div>
          </div>
        </div>
      )}

      {tab === "workshop" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-navy text-left text-xs uppercase text-white"><tr><th className="px-4 py-3">Attendee</th><th className="px-4 py-3">Tier</th><th className="px-4 py-3">Trial code</th><th className="px-4 py-3">Check-in</th></tr></thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {workshop.map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-3"><div className="font-semibold text-slate-900">{w.name}</div><div className="text-xs text-slate-500">{w.company} · {w.email}</div></td>
                    <td className="px-4 py-3"><span className="badge-blue">{w.tier.replace("_", " ")}</span></td>
                    <td className="px-4 py-3">{w.code ? <span className="badge-gold font-mono">{w.code}</span> : <button disabled={busy} onClick={() => act(() => opsIssueTrial(w.id), `BIGPIVOT60 issued to ${w.name}.`)} className="btn-secondary px-2 py-1 text-xs">Issue BIGPIVOT60</button>}</td>
                    <td className="px-4 py-3"><button disabled={busy} onClick={() => act(() => opsToggleCheckIn(w.id))} className={w.checkedIn ? "btn-gold px-3 py-1 text-xs" : "btn-secondary px-3 py-1 text-xs"}>{w.checkedIn ? "✓ Checked in" : "Check in"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card h-fit p-5 text-center">
            <h3 className="flex items-center justify-center gap-2 font-bold text-navy"><QrCode className="h-5 w-5" /> Event check-in QR</h3>
            <p className="mt-1 text-xs text-slate-600">Put this on the projector. Attendees scan, check in, and get a BIGPIVOT60 trial instantly.</p>
            <div className="mx-auto mt-3 w-[220px]" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <Link href="/workshop/checkin" className="mt-2 block break-all text-xs text-brand underline">{checkinUrl}</Link>
          </div>
        </div>
      )}

      {tab === "blueprint" && <div className="mt-6"><Blueprint {...blueprint} /></div>}
      {tab === "settings" && settings && <div className="mt-6"><AdminSettings {...settings} /></div>}
      {tab === "marine" && marine && <div className="mt-6"><MarineAdmin {...marine} /></div>}

      {published.map((p) => tab === p.key && (
        <section key={p.key} className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <ModuleView k={p.key} />
        </section>
      ))}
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
