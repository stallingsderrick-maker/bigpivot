"use client";

import { useMemo, useState, useTransition } from "react";
import { Explainer } from "@/components/easy/EasyMode";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, CheckCircle2, Copy, FileCheck2, Landmark, Plus, ShieldCheck, Sparkles, Trash2, Users, Vault, XCircle,
} from "lucide-react";
import { submitOnboarding, type OnboardingInput } from "@/app/actions";
import { BADGES, TRADES } from "@/lib/constants";
import { gateChecks, maskEin } from "@/lib/gate";
import { PRICING, usd } from "@/lib/fees";

const STEPS = [
  { t: "Business Entity", i: Building2 },
  { t: "Tax & Banking", i: Landmark },
  { t: "License & Insurance", i: ShieldCheck },
  { t: "Capabilities & Subs", i: Vault },
  { t: "References", i: Users },
  { t: "Review & Submit", i: FileCheck2 },
];

const emptyRef = { contactName: "", companyName: "", email: "", phone: "", projectSummary: "" };
const inOneYear = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);

const INITIAL: OnboardingInput = {
  legalName: "", dbaName: "", entityType: "LLC", primaryTrade: "HVAC", ein: "", w9Rev2024: false, bankAccountName: "",
  laraLicenseNumber: "", glCoverageAmount: 1000000, glExpiresAt: inOneYear, additionalInsured: "City of Detroit; Detroit Housing Commission",
  net45Capacity: false, usesSubcontractors: false, hasPerformanceBond: false, davisBaconReady: false, hudCapitalFundReady: false,
  badges: [], zipCode: "", bio: "", promoCode: "", subs: [], references: [emptyRef, emptyRef, emptyRef],
};

const DEMO: OnboardingInput = {
  ...INITIAL,
  legalName: "Grand River Mechanical LLC", dbaName: "GRM Heating & Cooling", entityType: "LLC", primaryTrade: "HVAC", ein: "38-4419027",
  w9Rev2024: true, bankAccountName: "Grand River Mechanical LLC", laraLicenseNumber: "MI-MECH-7130044", glCoverageAmount: 2000000,
  net45Capacity: true, usesSubcontractors: true, hasPerformanceBond: true, davisBaconReady: true, hudCapitalFundReady: true,
  badges: ["MBE", "Detroit-Based", "HUD Section 3"], zipCode: "48208",
  bio: "Commercial HVAC installation and service for multifamily, school and municipal buildings across Detroit.", promoCode: "BIGPIVOT60",
  subs: [
    { subCompanyName: "Woodbridge Sheet Metal LLC", trade: "Ductwork", glPolicyNumber: "GL-55102938", expiresAt: new Date(Date.now() + 200 * 86_400_000).toISOString().slice(0, 10) },
    { subCompanyName: "Fenkell Controls Inc.", trade: "BAS Controls", glPolicyNumber: "GL-66019233", expiresAt: new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10) },
  ],
  references: [
    { contactName: "Angela Brooks", companyName: "Continental Management", email: "abrooks@continental.demo", phone: "(313) 555-0142", projectSummary: "RTU replacements, 3 buildings" },
    { contactName: "Marcus Hill", companyName: "Hill & Sons GC", email: "mhill@hillgc.demo", phone: "(313) 555-0177", projectSummary: "Mechanical sub on charter school" },
    { contactName: "Tanya Reed", companyName: "Woodward Property Partners", email: "treed@wpp.demo", phone: "(313) 555-0110", projectSummary: "Office HVAC retrofit" },
    { contactName: "Paul Nguyen", companyName: "Eastern Market Lofts", email: "pnguyen@eml.demo", phone: "(313) 555-0188", projectSummary: "Boiler + chiller PM contract" },
  ],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function OnboardingWizard({ referredByToken, promo }: { referredByToken?: string; promo?: string }) {
  const [step, setStep] = useState(0);
  const [now] = useState(() => Date.now());
  const [f, setF] = useState<OnboardingInput>({ ...INITIAL, promoCode: promo ?? "" });
  const [pending, start] = useTransition();
  const [done, setDone] = useState<Awaited<ReturnType<typeof submitOnboarding>> | null>(null);
  const set = <K extends keyof OnboardingInput>(k: K, v: OnboardingInput[K]) => setF((p) => ({ ...p, [k]: v }));

  const bankMatch = !!f.bankAccountName && (norm(f.bankAccountName) === norm(f.legalName) || (!!f.dbaName && norm(f.bankAccountName) === norm(f.dbaName)));
  const laraFormatOk = /^MI-[A-Z]{3,4}-\d{6,8}$/.test(f.laraLicenseNumber);
  const checks = useMemo(
    () => gateChecks({
      entityType: f.entityType, einMasked: f.ein.replace(/\D/g, "").length === 9 ? maskEin(f.ein) : "", w9OnFile: f.w9Rev2024,
      bankNameMatch: bankMatch, laraLicenseNumber: f.laraLicenseNumber, laraVerified: laraFormatOk, glCoverageAmount: f.glCoverageAmount,
      glExpiresAt: f.glExpiresAt, net45Capacity: f.net45Capacity,
    }),
    [f, bankMatch, laraFormatOk],
  );
  const refCount = f.references.filter((r) => r.contactName && r.email).length;

  if (done?.ok) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
          <h1 className="mt-4 text-3xl font-extrabold text-navy">Application submitted</h1>
          <p className="mt-2 text-slate-600">
            {done.gatePass ? "All automated gate checks passed. " : "Some gate items need attention. "}
            Our compliance team reviews within 2 business days. Your profile stays hidden from search until approved.
          </p>
          {done.promoApplied && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-sm font-semibold text-gold">
              <Sparkles className="h-4 w-4" /> BIGPIVOT60 applied — 60 days free, then {usd(PRICING.subscriptionMonthly)}/mo
            </p>
          )}
        </div>
        <div className="mt-6 rounded-2xl border border-slate-200 bg-card p-6">
          <h2 className="font-bold text-navy">Reference verification links sent</h2>
          <p className="text-sm text-slate-600">Each reference confirms your work and is invited to post scopes for free. (Click to preview what they see.)</p>
          <ul className="mt-4 space-y-2">
            {done.references.map((r) => (
              <li key={r.verificationToken} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
                <span><b>{r.contactName}</b> · {r.companyName}</span>
                <Link href={`/verify-reference/${r.verificationToken}`} className="font-semibold text-brand hover:underline">Open link →</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/contractor/capability-statement" className="btn-primary">Build my Capability Statement</Link>
          <Link href="/admin" className="btn-secondary">View in Admin queue</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">Get Verified</h1>
          <p className="text-slate-600">Clear the No Jack Legs gate once — bid on municipal, school and commercial scopes forever.</p>
        </div>
        <button onClick={() => setF(DEMO)} className="btn-secondary"><Sparkles className="h-4 w-4 text-gold" /> Fill demo data</button>
      </div>

      <Explainer title="Why we ask for all this">Buyers like the City and DHC can only hire real, insured, licensed businesses. Passing these checks once means you can quote public and private jobs here forever. Tip: click <b>Fill demo data</b> to see a complete example. Stuck? Our Bid-Ready team can do it for you.</Explainer>
      {/* Progress */}
      <ol className="mt-8 grid grid-cols-3 gap-2 md:grid-cols-6">
        {STEPS.map((s, i) => (
          <li key={s.t}>
            <button onClick={() => setStep(i)} className="w-full text-left">
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-slate-200"}`} />
              <div className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${i === step ? "text-navy" : "text-slate-400"}`}>
                <s.i className="h-3.5 w-3.5" /> {s.t}
              </div>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          {step === 0 && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-navy">Tell us about your business</h2>
              <div>
                <span className="label">Entity type</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { v: "LLC", l: "LLC" }, { v: "CORPORATION", l: "Corporation (C-Corp)" }, { v: "S_CORP", l: "S-Corp" }, { v: "SOLE_PROPRIETOR", l: "Sole Proprietor" },
                  ].map((o) => (
                    <button key={o.v} type="button" onClick={() => set("entityType", o.v)}
                      className={`rounded-lg border-2 p-3 text-left text-sm font-semibold ${f.entityType === o.v ? "border-brand bg-blue-50 text-navy" : "border-slate-200 text-slate-700"}`}>
                      {o.l}
                    </button>
                  ))}
                </div>
                {f.entityType === "SOLE_PROPRIETOR" && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-red-600"><XCircle className="h-4 w-4" /> Sole proprietors cannot pass the gate. Form an LLC first — our Concierge can help.</p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Legal business name</label><input className="input" value={f.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="As registered with LARA" /></div>
                <div><label className="label">DBA (optional)</label><input className="input" value={f.dbaName} onChange={(e) => set("dbaName", e.target.value)} /></div>
                <div>
                  <label className="label">Primary trade</label>
                  <select className="input" value={f.primaryTrade} onChange={(e) => set("primaryTrade", e.target.value)}>{TRADES.map((t) => <option key={t}>{t}</option>)}</select>
                </div>
                <div><label className="label">Business ZIP</label><input className="input" value={f.zipCode} onChange={(e) => set("zipCode", e.target.value)} placeholder="482xx" /></div>
              </div>
              <div><label className="label">Short bio</label><textarea className="input" rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} /></div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-navy">Tax ID, W-9 & business banking</h2>
              <div>
                <label className="label">EIN</label>
                <input className="input font-mono" value={f.ein} onChange={(e) => set("ein", e.target.value)} placeholder="XX-XXXXXXX" />
                <p className="mt-1 text-xs text-slate-500">
                  Stored only as <span className="font-mono font-semibold">{f.ein ? maskEin(f.ein) : "**-***____"}</span>. Raw EINs are never saved or shown publicly.
                </p>
              </div>
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-card p-4">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={f.w9Rev2024} onChange={(e) => set("w9Rev2024", e.target.checked)} />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">Upload signed W-9 (Rev. March 2024)</span>
                  <span className="block text-xs text-slate-500">Older revisions are rejected. File is encrypted and visible only to compliance staff.</span>
                </span>
              </label>
              <div>
                <label className="label">Name on business bank account</label>
                <input className="input" value={f.bankAccountName} onChange={(e) => set("bankAccountName", e.target.value)} placeholder="Must match legal name or DBA" />
                {f.bankAccountName && (
                  <p className={`mt-2 flex items-center gap-1.5 text-sm font-medium ${bankMatch ? "text-emerald-600" : "text-red-600"}`}>
                    {bankMatch ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {bankMatch ? "Matches legal/DBA name" : `Does not match "${f.legalName || "legal name"}"${f.dbaName ? ` or "${f.dbaName}"` : ""}`}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500">Verified via Stripe Connect. Routing and account numbers never touch our public servers.</p>
              </div>
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-card p-4">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={f.net45Capacity} onChange={(e) => set("net45Capacity", e.target.checked)} />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">We can carry Net-30/45 payment terms</span>
                  <span className="block text-xs text-slate-500">Municipal buyers typically pay 30–45 days after invoice approval.</span>
                </span>
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-navy">Michigan LARA license & General Liability</h2>
              <div>
                <label className="label">LARA license number</label>
                <input className="input font-mono" value={f.laraLicenseNumber} onChange={(e) => set("laraLicenseNumber", e.target.value.toUpperCase())} placeholder="MI-MECH-7100000" />
                {f.laraLicenseNumber && (
                  <p className={`mt-2 flex items-center gap-1.5 text-sm font-medium ${laraFormatOk ? "text-emerald-600" : "text-amber-600"}`}>
                    {laraFormatOk ? <><BadgeCheck className="h-4 w-4" /> Active license found in LARA registry (demo lookup)</> : "Format: MI-XXXX-0000000"}
                  </p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">GL per-occurrence limit</label>
                  <select className="input" value={f.glCoverageAmount} onChange={(e) => set("glCoverageAmount", Number(e.target.value))}>
                    {[500000, 1000000, 2000000, 3000000, 5000000].map((v) => <option key={v} value={v}>{usd(v)}</option>)}
                  </select>
                </div>
                <div><label className="label">Policy expiration</label><input type="date" className="input" value={f.glExpiresAt} onChange={(e) => set("glExpiresAt", e.target.value)} /></div>
              </div>
              <div><label className="label">Additional insured entities</label><input className="input" value={f.additionalInsured} onChange={(e) => set("additionalInsured", e.target.value)} /></div>

              {/* ACORD preview */}
              <div className="overflow-hidden rounded-lg border-2 border-slate-800 font-mono text-[11px]">
                <div className="flex justify-between bg-slate-800 px-3 py-1.5 text-white"><span className="font-bold">ACORD 25 — CERTIFICATE OF LIABILITY INSURANCE</span><span>PREVIEW</span></div>
                <div className="grid grid-cols-2 divide-x divide-slate-300 border-b border-slate-300">
                  <div className="p-2"><div className="text-slate-500">INSURED</div><div className="font-bold">{f.legalName || "—"}</div><div>Detroit, MI {f.zipCode}</div></div>
                  <div className="p-2"><div className="text-slate-500">CERTIFICATE HOLDER</div><div className="font-bold">{f.additionalInsured.split(";")[0] || "—"}</div></div>
                </div>
                <div className="grid grid-cols-3 divide-x divide-slate-300 p-0">
                  <div className="p-2"><div className="text-slate-500">TYPE</div>COMMERCIAL GENERAL LIABILITY</div>
                  <div className="p-2"><div className="text-slate-500">EACH OCCURRENCE</div><span className={f.glCoverageAmount >= 1_000_000 ? "font-bold text-emerald-700" : "font-bold text-red-600"}>{usd(f.glCoverageAmount)}</span></div>
                  <div className="p-2"><div className="text-slate-500">POLICY EXP</div>{f.glExpiresAt}</div>
                </div>
                <div className="border-t border-slate-300 p-2 text-slate-600">ADDL INSD: {f.additionalInsured || "—"}</div>
              </div>
              {f.glCoverageAmount < 1_000_000 && <p className="text-sm font-medium text-red-600">Minimum $1,000,000 per occurrence required.</p>}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-navy">Capabilities, certifications & subcontractors</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  ["hasPerformanceBond", "Performance & payment bond capacity"],
                  ["davisBaconReady", "Davis-Bacon / certified payroll ready"],
                  ["hudCapitalFundReady", "HUD Capital Fund / Section 3 ready"],
                ] as const).map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-card p-3 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-brand" checked={f[k]} onChange={(e) => set(k, e.target.checked)} /> {l}
                  </label>
                ))}
              </div>
              <div>
                <span className="label">Certifications</span>
                <div className="flex flex-wrap gap-2">
                  {BADGES.map((b) => {
                    const on = f.badges.includes(b);
                    return (
                      <button key={b} type="button" onClick={() => set("badges", on ? f.badges.filter((x) => x !== b) : [...f.badges, b])}
                        className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-gold bg-amber-50 text-gold" : "border-slate-300 text-slate-600"}`}>
                        {on && <Check className="mr-1 inline h-3.5 w-3.5" />}{b}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border-2 border-dashed border-brand/30 bg-blue-50/40 p-4">
                <label className="flex items-center justify-between gap-4">
                  <span>
                    <span className="block font-bold text-navy">I&apos;m a Prime GC — I use subcontractors</span>
                    <span className="block text-xs text-slate-600">Unlocks the Sub-Tier COI Vault to track every sub&apos;s insurance certificate.</span>
                  </span>
                  <button type="button" role="switch" aria-checked={f.usesSubcontractors} onClick={() => set("usesSubcontractors", !f.usesSubcontractors)}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${f.usesSubcontractors ? "bg-brand" : "bg-slate-300"}`}>
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${f.usesSubcontractors ? "left-6" : "left-1"}`} />
                  </button>
                </label>
                {f.usesSubcontractors && (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-navy"><Vault className="h-4 w-4 text-gold" /> Sub-Tier COI Vault</div>
                    {f.subs.map((s, i) => {
                      const days = Math.ceil((new Date(s.expiresAt).getTime() - now) / 86_400_000);
                      const status = isNaN(days) ? "—" : days < 0 ? "EXPIRED" : days < 30 ? "EXPIRING" : "ACTIVE";
                      const upd = (k: keyof typeof s, v: string) => set("subs", f.subs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                      return (
                        <div key={i} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-[1.3fr_1fr_1fr_1fr_auto_auto] sm:items-center">
                          <input className="input" placeholder="Sub company" value={s.subCompanyName} onChange={(e) => upd("subCompanyName", e.target.value)} />
                          <input className="input" placeholder="Trade" value={s.trade} onChange={(e) => upd("trade", e.target.value)} />
                          <input className="input" placeholder="GL policy #" value={s.glPolicyNumber} onChange={(e) => upd("glPolicyNumber", e.target.value)} />
                          <input type="date" className="input" value={s.expiresAt} onChange={(e) => upd("expiresAt", e.target.value)} />
                          <span className={`rounded-full px-2 py-1 text-center text-[10px] font-bold ${status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : status === "EXPIRING" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"}`}>{status}</span>
                          <button type="button" onClick={() => set("subs", f.subs.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4 text-slate-400" /></button>
                        </div>
                      );
                    })}
                    <button type="button" onClick={() => set("subs", [...f.subs, { subCompanyName: "", trade: "", glPolicyNumber: "", expiresAt: inOneYear }])} className="btn-secondary text-xs">
                      <Plus className="h-3.5 w-3.5" /> Add subcontractor COI
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-navy">Commercial / GC references <span className="text-sm font-medium text-slate-500">({refCount}/5 · minimum 3)</span></h2>
              <p className="text-sm text-slate-600">Each reference gets a secure link to confirm your past performance — and a free invite to post their own scopes on Big Pivot.</p>
              {f.references.map((r, i) => {
                const upd = (k: keyof typeof r, v: string) => set("references", f.references.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                return (
                  <div key={i} className="rounded-lg border border-slate-200 bg-card p-4">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase text-slate-500">
                      Reference {i + 1} {i < 3 && <span className="text-red-500">*</span>}
                      {i >= 3 && <button type="button" onClick={() => set("references", f.references.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input className="input" placeholder="Contact name" value={r.contactName} onChange={(e) => upd("contactName", e.target.value)} />
                      <input className="input" placeholder="Company" value={r.companyName} onChange={(e) => upd("companyName", e.target.value)} />
                      <input className="input" type="email" placeholder="Email" value={r.email} onChange={(e) => upd("email", e.target.value)} />
                      <input className="input" placeholder="Phone" value={r.phone} onChange={(e) => upd("phone", e.target.value)} />
                      <input className="input sm:col-span-2" placeholder="Project summary (scope, year, value)" value={r.projectSummary} onChange={(e) => upd("projectSummary", e.target.value)} />
                    </div>
                  </div>
                );
              })}
              {f.references.length < 5 && (
                <button type="button" onClick={() => set("references", [...f.references, emptyRef])} className="btn-secondary"><Plus className="h-4 w-4" /> Add reference</button>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-navy">Review & submit</h2>
              <ul className="space-y-2">
                {checks.map((c) => (
                  <li key={c.key} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${c.pass ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}>
                    {c.pass ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} {c.label}
                  </li>
                ))}
                <li className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${refCount >= 3 ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}>
                  {refCount >= 3 ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />} 3–5 commercial references ({refCount})
                </li>
              </ul>
              <div className="rounded-xl border border-slate-200 bg-card p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-navy">Verified Contractor Membership</div>
                    <div className="text-sm text-slate-600">{usd(PRICING.subscriptionMonthly)}/month · cancel anytime</div>
                  </div>
                  {f.promoCode.trim().toUpperCase() === PRICING.promoCode && <span className="badge-gold">60 days free</span>}
                </div>
                <div className="mt-3 flex gap-2">
                  <input className="input font-mono uppercase" placeholder="Promo code" value={f.promoCode} onChange={(e) => set("promoCode", e.target.value)} />
                  <button type="button" onClick={() => set("promoCode", PRICING.promoCode)} className="btn-secondary whitespace-nowrap text-xs"><Copy className="h-3.5 w-3.5" /> Use {PRICING.promoCode}</button>
                </div>
              </div>
              {done && !done.ok && <p className="text-sm font-medium text-red-600">{done.error}</p>}
              <button disabled={pending || refCount < 3 || !f.legalName} onClick={() => start(async () => setDone(await submitOnboarding({ ...f, referredByToken })))} className="btn-primary w-full py-3 text-base">
                {pending ? "Submitting…" : "Submit for Verification"}
              </button>
            </div>
          )}

          <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
            <button disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back</button>
            {step < STEPS.length - 1 && <button onClick={() => setStep((s) => s + 1)} className="btn-primary">Continue <ArrowRight className="h-4 w-4" /></button>}
          </div>
        </div>

        {/* Live gate sidebar */}
        <aside className="h-fit rounded-2xl border-2 border-gold-bright/60 bg-amber-50/40 p-5 lg:sticky lg:top-24">
          <h3 className="flex items-center gap-2 font-bold text-navy"><ShieldCheck className="h-5 w-5 text-gold" /> No Jack Legs Gate</h3>
          <p className="mt-1 text-xs text-slate-500">Live status — all must pass to appear in search.</p>
          <ul className="mt-4 space-y-2">
            {checks.map((c) => (
              <li key={c.key} className="flex items-start gap-2 text-xs">
                {c.pass ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-slate-300" />}
                <span className={c.pass ? "text-slate-900" : "text-slate-500"}>{c.label}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-gold-bright transition-all" style={{ width: `${(checks.filter((c) => c.pass).length / checks.length) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs font-semibold text-slate-600">{checks.filter((c) => c.pass).length} of {checks.length} complete</p>
          <div className="mt-5 rounded-lg bg-white p-3 text-xs text-slate-600">
            Stuck on paperwork? <b className="text-navy">Concierge Bid-Ready</b> — {usd(PRICING.conciergeOrganized)} organized / {usd(PRICING.conciergeDisorganized)} disorganized.
          </div>
        </aside>
      </div>
    </div>
  );
}
