"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, PartyPopper, ShieldCheck, Sparkles } from "lucide-react";
import { setRole, submitOnboarding, tourStep, type OnboardingInput } from "@/app/actions";
import { useRouter } from "next/navigation";
import { JoinHelp, StepHelp } from "./JoinHelp";
import { BADGES, TRADES } from "@/lib/constants";
import { Explainer } from "@/components/easy/EasyMode";

type Ref = { contactName: string; companyName: string; email: string; phone: string; projectSummary: string };
const blankRef = (): Ref => ({ contactName: "", companyName: "", email: "", phone: "", projectSummary: "" });
const TRADE_EMOJI: Record<string, string> = { HVAC: "❄️", Electrical: "⚡", Plumbing: "🚰", Roofing: "🏠", Landscaping: "🌳", "Commercial Alteration": "🔨", "Low-Voltage/Security": "📹" };
const MISSING_SHORT: Record<string, string> = {
  entity: "Form an LLC or corporation", ein: "Add your EIN (tax ID)", w9: "Current W-9 form", bank: "Business bank account in your company's name",
  lara: "Michigan LARA license number", gl: "$1M liability insurance certificate", net45: "A plan for 30–45 day payment terms",
};
const inAYear = () => new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);

// A one-question-at-a-time contractor sign-up. No menus, big buttons, a progress bar that fills up.
// Sample answers for the guided tour (/regina) so a demo sign-up is just "Next, Next, Next".
const SAMPLE = () => ({
  trade: "HVAC", legalName: "Eastside Comfort Mechanical LLC", dbaName: "Eastside Comfort", entityType: "LLC", zipCode: "48214", ein: "38-4417262", lara: "MI-MECH-7104455", glAmount: 1000000, glExpires: inAYear(),
  w9: true as boolean | null, bankName: "Eastside Comfort Mechanical LLC", net45: true as boolean | null, badges: ["Detroit-Based", "MBE"], usesSubs: false, contactName: "Marcus Bell", phone: "(313) 555-0142", email: "marcus@eastsidecomfort.sample",
  refs: [
    { contactName: "Tanya Rhodes", companyName: "Rivertown Property Group", email: "tanya@rivertown.sample", phone: "(313) 555-0170", projectSummary: "Replaced 12 rooftop units, 2025" },
    { contactName: "Leon Carter", companyName: "Carter General Contracting", email: "leon@cartergc.sample", phone: "(313) 555-0188", projectSummary: "HVAC sub on a 40-unit rehab" },
    { contactName: "Gloria Diaz", companyName: "Mexicantown Bakery", email: "gloria@mxbakery.sample", phone: "(313) 555-0119", projectSummary: "Kitchen exhaust and furnace install" },
  ],
});

export function JoinFlow({ promo, trialDays, referredByToken, tour = false }: { promo: string; trialDays: number; referredByToken?: string; tour?: boolean }) {
  const [step, setStep] = useState(0);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ gatePass: boolean; promoApplied: boolean; id: string; missing: { key: string; label: string }[] } | null>(null);
  const [f, setF] = useState(() => tour ? SAMPLE() : {
    trade: "", legalName: "", dbaName: "", entityType: "", zipCode: "", ein: "", lara: "", glAmount: 0, glExpires: inAYear(),
    w9: null as boolean | null, bankName: "", net45: null as boolean | null, badges: [] as string[], usesSubs: false, contactName: "", phone: "", email: "", refs: [blankRef(), blankRef(), blankRef()],
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const steps: { title: string; sub: string; ok: boolean; body: React.ReactNode; skip?: boolean }[] = [
    {
      title: "Let's get you on Big Pivot 👋", sub: `Takes about 10 minutes. Your first ${trialDays} days are free.`, ok: true,
      body: (
        <div className="space-y-3 text-left">
          <p className="text-slate-700">Big Pivot connects verified Detroit contractors with City, DHC, school and commercial work — and holds payment safely until the job is done.</p>
          <div className="rounded-xl bg-card p-4 text-sm">
            <div className="font-bold text-navy">Have these nearby (it&apos;s OK if you don&apos;t have them all):</div>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {["Your business name (LLC or Corp)", "EIN (tax ID)", "Michigan LARA license number", "Insurance certificate ($1M liability)", "Business bank account name", "2–3 past clients who'd vouch for you"].map((x) => <li key={x} className="flex gap-1.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{x}</li>)}
            </ul>
          </div>
        </div>
      ),
    },
    {
      title: "What kind of work do you do?", sub: "Pick your main trade.", ok: !!f.trade,
      body: <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{TRADES.map((t) => <Tile key={t} on={f.trade === t} onClick={() => { set("trade", t); setStep(2); }}><span className="text-2xl">{TRADE_EMOJI[t] ?? "🛠️"}</span><span className="mt-1 block font-semibold">{t}</span></Tile>)}</div>,
    },
    {
      title: "What's your business called?", sub: "Use the exact name on your state filing.", ok: f.legalName.trim().length > 2 && !!f.entityType,
      body: (
        <div className="space-y-3 text-left">
          <Field label="Legal business name"><input className="input text-lg" value={f.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Grand River Mechanical LLC" autoFocus /></Field>
          <Field label="Do you go by another name? (optional)"><input className="input" value={f.dbaName} onChange={(e) => set("dbaName", e.target.value)} placeholder="Grand River Heating" /></Field>
          <div className="label">Business type</div>
          <div className="grid grid-cols-3 gap-2">{[["LLC", "LLC", "Most small contractors"], ["CORPORATION", "Corporation", "Inc. or Corp."], ["SOLE_PROP", "Just me (sole prop)", "No LLC filed yet"]].map(([k, l, h]) => <Tile key={k} on={f.entityType === k} onClick={() => set("entityType", k)}><span className="block">{l}</span><span className="block text-xs font-normal text-slate-500">{h}</span></Tile>)}</div>
          {f.entityType === "SOLE_PROP" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No problem — keep going! To bid on City and DHC work you&apos;ll need an LLC or corporation. Our Bid-Ready team can help you set one up.</p>}
        </div>
      ),
    },
    {
      title: "Where are you, and what's your tax ID?", sub: "We only keep the last 4 digits of your EIN — it's never shown to anyone.", ok: /^\d{5}$/.test(f.zipCode),
      body: (
        <div className="space-y-3 text-left">
          <Field label="Business ZIP code"><input className="input text-lg" inputMode="numeric" maxLength={5} value={f.zipCode} onChange={(e) => set("zipCode", e.target.value.replace(/\D/g, ""))} placeholder="48207" autoFocus /></Field>
          <Field label="EIN (optional now)"><input className="input font-mono" value={f.ein} onChange={(e) => set("ein", e.target.value)} placeholder="12-3456789" autoComplete="off" /></Field>
        </div>
      ),
    },
    {
      title: "Your Michigan license", sub: "From LARA. Don't have it handy? Skip and add it later.", ok: true, skip: !f.lara,
      body: (
        <div className="space-y-2 text-left">
          <Field label="LARA license number"><input className="input font-mono text-lg" value={f.lara} onChange={(e) => set("lara", e.target.value.toUpperCase())} placeholder="MI-MECH-7100000" autoFocus /></Field>
          <p className="text-xs text-slate-500">Looks like MI-MECH-7100000 or MI-ELEC-6200000.</p>
        </div>
      ),
    },
    {
      title: "Insurance", sub: "How much general liability coverage do you carry?", ok: f.glAmount > 0,
      body: (
        <div className="space-y-3 text-left">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([[500000, "Under $1M", "or no policy yet"], [1000000, "$1M", "Meets the minimum"], [2000000, "$2M", "Bigger commercial jobs"], [5000000, "$5M+", "Large / government"]] as const).map(([v, l, h]) => <Tile key={v} on={f.glAmount === v} onClick={() => set("glAmount", v)}><span className="block">{l}</span><span className="block text-xs font-normal text-slate-500">{h}</span></Tile>)}</div>
          {f.glAmount > 0 && f.glAmount < 1000000 && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">You&apos;ll need $1M to be listed. Keep going — we can connect you with an insurance agent.</p>}
          <Field label="When does it expire?"><input type="date" className="input" value={f.glExpires} onChange={(e) => set("glExpires", e.target.value)} /></Field>
        </div>
      ),
    },
    {
      title: "Quick yes or no", sub: "Three fast ones.", ok: f.w9 !== null && f.net45 !== null,
      body: (
        <div className="space-y-4 text-left">
          <YesNo q="Do you have a current W-9 (March 2024 version)?" v={f.w9} on={(v) => set("w9", v)} hint="A free one-page IRS form with your business name and EIN. Says “Rev. March 2024” in the top-left corner. No? Pick No — it takes 5 minutes later." />
          <YesNo q="Can your business wait 30–45 days to get paid on government jobs?" v={f.net45} on={(v) => set("net45", v)} hint="Many City jobs pay this way. If not, ask us about getting paid early." />
          <Field label="What name is on your business bank account?"><input className="input" value={f.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder={f.legalName || "Same as your business name"} /></Field>
          <p className="-mt-1 text-xs text-slate-500">Look at the top of your bank statement. It should match your business name or DBA — a personal account won&apos;t count. No business account yet? Leave it blank.</p>
        </div>
      ),
    },
    {
      title: "Anything that makes you stand out?", sub: "Tap all that apply — buyers search for these.", ok: true,
      body: (
        <div className="space-y-3">
          <div className="flex flex-wrap justify-center gap-2">{BADGES.map((b) => <button key={b} type="button" onClick={() => set("badges", f.badges.includes(b) ? f.badges.filter((x) => x !== b) : [...f.badges, b])} className={`rounded-full border-2 px-4 py-2 text-sm font-semibold ${f.badges.includes(b) ? "border-gold bg-amber-50 text-gold" : "border-slate-200 bg-white text-slate-700"}`}>{f.badges.includes(b) && "✓ "}{b}</button>)}</div>
          <label className="mx-auto flex max-w-sm items-center justify-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={f.usesSubs} onChange={(e) => set("usesSubs", e.target.checked)} /> I&apos;m a general contractor and use subcontractors</label>
        </div>
      ),
    },
    {
      title: "Who can vouch for you?", sub: "Past clients or GCs. We'll send them a quick link. Add them now or later.", ok: true,
      body: (
        <div className="space-y-2 text-left">
          {f.refs.map((r, i) => (
            <div key={i} className="grid gap-2 rounded-xl bg-card p-2 sm:grid-cols-3">
              <input className="input" placeholder={`Name #${i + 1}`} value={r.contactName} onChange={(e) => set("refs", f.refs.map((x, j) => j === i ? { ...x, contactName: e.target.value } : x))} />
              <input className="input" placeholder="Company" value={r.companyName} onChange={(e) => set("refs", f.refs.map((x, j) => j === i ? { ...x, companyName: e.target.value } : x))} />
              <input className="input" type="email" placeholder="Email" value={r.email} onChange={(e) => set("refs", f.refs.map((x, j) => j === i ? { ...x, email: e.target.value } : x))} />
            </div>
          ))}
          <p className="text-xs text-slate-500">Each reference that confirms your work raises your Trust Score.</p>
        </div>
      ),
    },
    {
      title: "Last step — how do we reach you?", sub: "So we can tell you when you're approved and when work comes in.", ok: f.contactName.trim().length > 1 && /\S+@\S+\.\S+/.test(f.email),
      body: (
        <div className="space-y-3 text-left">
          <Field label="Your name"><input className="input" value={f.contactName} onChange={(e) => set("contactName", e.target.value)} autoFocus /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="Mobile (for job alerts)"><input className="input" type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          </div>
          {promo && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">🎁 Code <b>{promo}</b> applied — your first {trialDays} days are free.</p>}
        </div>
      ),
    },
  ];

  // Readiness meter: grows as they fill things in (the fun part).
  const checks = [f.entityType === "LLC" || f.entityType === "CORPORATION", f.ein.replace(/\D/g, "").length === 9, f.w9 === true, !!f.bankName, /^MI-[A-Z]{3,4}-\d{6,8}$/.test(f.lara), f.glAmount >= 1000000, f.net45 === true];
  const readiness = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const last = step === steps.length - 1;
  const cur = steps[step];

  const submit = () => start(async () => {
    setError("");
    const input: OnboardingInput = {
      legalName: f.legalName.trim(), dbaName: f.dbaName.trim(), entityType: f.entityType || "LLC", primaryTrade: f.trade, ein: f.ein, w9Rev2024: !!f.w9,
      bankAccountName: f.bankName.trim() || f.legalName.trim(), laraLicenseNumber: f.lara.trim(), glCoverageAmount: f.glAmount, glExpiresAt: f.glExpires,
      additionalInsured: "", net45Capacity: !!f.net45, usesSubcontractors: f.usesSubs, hasPerformanceBond: false, davisBaconReady: false, hudCapitalFundReady: false,
      badges: f.badges, zipCode: f.zipCode, bio: `Contact: ${f.contactName} · ${f.email}${f.phone ? ` · ${f.phone}` : ""}`, promoCode: promo, referredByToken,
      quickStart: true, subs: [], references: f.refs.filter((r) => r.contactName && r.email),
      contactName: f.contactName.trim(), contactEmail: f.email.trim(), contactPhone: f.phone.trim(),
    };
    const r = await submitOnboarding(input);
    if (!r.ok) { setError(r.error); return; }
    setDone({ gatePass: r.gatePass, promoApplied: r.promoApplied, id: r.id, missing: r.missing });
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-b from-card to-white">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 py-6">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-extrabold text-navy"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy"><ShieldCheck className="h-4 w-4 text-gold-bright" /></span>Big Pivot</span>
          <span className="flex items-center gap-3">
            {!done && <span className="text-xs font-semibold text-slate-500">Step {step + 1} of {steps.length}</span>}
            {tour && <Link href="/tour" className="text-xs font-semibold text-brand hover:underline">← Back to the tour</Link>}
          </span>
        </div>
        {tour && !done && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-center text-xs text-amber-900">Sample answers are already filled in — just press <b>Next</b> on each screen.</p>}
        {!done && (
          <>
            <div className="mt-3 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-brand transition-all duration-500" style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
            {step > 0 && <div className="mt-2 flex items-center justify-end gap-2 text-xs text-slate-600"><Sparkles className="h-3.5 w-3.5 text-gold" /> Bid-ready meter <span className="h-1.5 w-24 rounded-full bg-slate-200"><span className="block h-1.5 rounded-full bg-gold-bright transition-all" style={{ width: `${readiness}%` }} /></span><b>{readiness}%</b></div>}
          </>
        )}

        <div className="my-auto py-8 text-center">
          {done ? (
            <div className="space-y-4">
              <PartyPopper className="mx-auto h-16 w-16 text-gold" />
              <h1 className="text-3xl font-extrabold text-navy">You&apos;re in! 🎉</h1>
              <p className="text-slate-700">Thanks, {f.contactName.split(" ")[0] || "friend"}. Our team is reviewing <b>{f.legalName}</b> now. {done.gatePass ? "Everything we need looks complete — expect approval soon." : "You're registered — just a few things left before you can be listed."}</p>
              {done.missing.length > 0 && (
                <div className="mx-auto max-w-sm rounded-xl border-2 border-gold-bright bg-amber-50 p-4 text-left text-sm">
                  <div className="font-bold text-navy">Still needed to get listed</div>
                  <ul className="mt-1 space-y-1 text-slate-700">{done.missing.map((m) => <li key={m.key} className="flex gap-1.5"><span className="text-gold">•</span>{MISSING_SHORT[m.key] ?? m.label}</li>)}</ul>
                  <p className="mt-2 text-slate-700">We just sent this checklist to <b>{f.email}</b>{f.phone ? <> and by text to <b>{f.phone}</b></> : null}.</p>
                  <Link href={`/checkout/bid-ready?c=${done.id}`} className="btn-gold mt-3 w-full justify-center">Have our team get you ready</Link>
                  <p className="mt-1 text-center text-xs text-slate-500">We handle the paperwork, insurance and license for you.</p>
                </div>
              )}
              {done.promoApplied && <p className="font-semibold text-emerald-700">Your {trialDays}-day free trial has started.</p>}
              <div className="mx-auto max-w-sm rounded-xl bg-card p-4 text-left text-sm">
                <div className="font-bold text-navy">What happens next</div>
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-slate-700"><li>We check your license and insurance.</li><li>Your references get a quick link to vouch for you.</li><li>Once approved, you&apos;ll get alerts when matching jobs post.</li></ol>
              </div>
              {tour ? (
                <button disabled={pending} onClick={() => start(async () => { await tourStep("file", done.id); router.push("/tour/file"); })} className="btn-primary px-6 py-3 text-base">{pending ? "Opening…" : "Next: see what we keep on file"} <ArrowRight className="h-4 w-4" /></button>
              ) : (<>
              <button disabled={pending} onClick={() => start(async () => { await setRole("CONTRACTOR"); router.push("/contractor?welcome=1"); })} className="btn-primary px-6 py-3 text-base">{pending ? "Opening…" : "Go to my dashboard"} <ArrowRight className="h-4 w-4" /></button>
              <div><Link href="/bids" className="text-sm font-semibold text-brand hover:underline">Or browse open jobs</Link></div>
              </>)}
            </div>
          ) : (
            <div key={step} className="animate-[fadein_.3s_ease-out]">
              <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">{cur.title}</h1>
              <p className="mt-1 text-slate-600">{cur.sub}</p>
              {step === 0 && <div className="mt-3 text-left"><Explainer title="Why sign up?">Only checked, licensed and insured contractors are listed, so buyers trust them. That means better jobs and payment that&apos;s held safely before you start.</Explainer></div>}
              <div className="mt-6">{cur.body}</div>
              <StepHelp step={step} />
              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            </div>
          )}
        </div>

        {!done && <JoinHelp step={step} />}
        {!done && (
          <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 py-3 backdrop-blur">
            <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending} className="btn-secondary disabled:invisible"><ArrowLeft className="h-4 w-4" /> Back</button>
            {last ? (
              <button onClick={submit} disabled={!cur.ok || pending} className="btn-gold px-6 py-3 text-base disabled:opacity-50">{pending ? "Sending…" : "Finish & join 🎉"}</button>
            ) : (
              <button onClick={() => setStep((s) => s + 1)} disabled={!cur.ok} className="btn-primary px-6 py-3 text-base disabled:opacity-50">{step === 0 ? "Let's go" : cur.skip ? "Skip for now" : "Next"} <ArrowRight className="h-4 w-4" /></button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Tile({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={on} className={`rounded-xl border-2 p-3 text-sm transition ${on ? "border-brand bg-blue-50 text-navy shadow" : "border-slate-200 bg-white text-slate-700 hover:border-brand/40"}`}>{children}</button>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
function YesNo({ q, v, on, hint }: { q: string; v: boolean | null; on: (v: boolean) => void; hint?: string }) {
  return (
    <div>
      <div className="font-semibold text-slate-800">{q}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
      <div className="mt-2 grid grid-cols-2 gap-2"><Tile on={v === true} onClick={() => on(true)}>👍 Yes</Tile><Tile on={v === false} onClick={() => on(false)}>Not yet</Tile></div>
    </div>
  );
}
