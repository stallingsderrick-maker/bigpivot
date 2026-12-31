"use client";

import { useState } from "react";
import { HelpCircle, X } from "lucide-react";

// Help for each step (same order as the steps in JoinFlow): why we ask, where to find it, what to do without it.
export type StepTip = { q: string; a: string; where?: string[]; dontHave?: string; links?: { label: string; href: string }[] };
export const STEP_TIPS: StepTip[] = [
  { q: "Is this free?", a: "Signing up is free, and your first 60 days of membership are free with the code that's already applied. You only pay a small fee when you get paid for a job through Big Pivot.",
    where: ["Have your business papers nearby if you can — but you can finish without them.", "Takes about 10 minutes. Your answers save as you go."], dontHave: "Missing things is normal. Finish anyway — we'll send you a checklist and can do the paperwork for you." },
  { q: "Which trade should I pick?", a: "Pick the work you do most and want more of. It's how we send you the right jobs.",
    where: ["Pick the trade on your LARA license if you have one.", "Do several trades? Pick the one that brings in the most money — you can add others later from your dashboard.", "\"Commercial Alteration\" = build-outs, drywall, doors, ADA work and general remodeling."] },
  { q: "Why do you need an LLC or corporation?", a: "Owners, property managers and agencies want to hire a real, insured business — it protects them and you, and it keeps your personal assets separate from the business.",
    where: ["Use the exact name on your Michigan filing (Articles of Organization or Incorporation) — including \"LLC\" or \"Inc.\".", "Look it up for free on Michigan's business entity search (LARA → Corporations Division).", "\"Another name\" is your DBA (assumed name) — the name on your truck or sign."],
    dontHave: "Sole proprietor? Keep going and pick \"Just me\". Forming an LLC in Michigan is online and costs about $50 — or our Bid-Ready team can file it for you.",
    links: [{ label: "Michigan business filing (LARA)", href: "https://www.michigan.gov/lara/bureau-list/cscl" }] },
  { q: "Where do I find my EIN, and is it safe?", a: "Your EIN is your business tax ID — 9 digits like 12-3456789. We only keep the last 4 digits, and they're never shown to anyone.",
    where: ["On the IRS letter you got when you applied (called a CP 575).", "On past business tax returns, or ask your accountant.", "Your bank also has it — it's on your business account papers."],
    dontHave: "Get one free from the IRS online in about 10 minutes. Never pay a website to get an EIN — it's free at irs.gov.",
    links: [{ label: "Apply for a free EIN (IRS)", href: "https://www.irs.gov/businesses/small-businesses-self-employed/apply-for-an-employer-identification-number-ein-online" }] },
  { q: "Where do I find my license number?", a: "Your Michigan LARA license proves you're licensed for your trade. We check it so buyers don't have to.",
    where: ["Printed on your license card or wall certificate.", "Look yourself up by name on Michigan's free license search.", "Format looks like MI-MECH-7100000 — type it the way it's printed and we'll check it."],
    dontHave: "Skip it for now and we'll remind you. Some trades (like landscaping) don't need a state license — our team will note that.",
    links: [{ label: "Look up a Michigan license (LARA)", href: "https://www.michigan.gov/lara" }] },
  { q: "What insurance do I need?", a: "General liability of at least $1 million per occurrence. It's what most owners and agencies require before you set foot on a job.",
    where: ["Check your certificate of insurance (ACORD 25) — look at \"Each occurrence\" under General Liability.", "Not sure? Call or text your agent and ask: \"Can you send my COI showing general liability limits?\" It's free and usually same day.", "The expiration date is on the same form."],
    dontHave: "Under $1M or no policy yet? Pick what you have and keep going. Raising to $1M often costs less than people think — we can connect you with agents who insure contractors." },
  { q: "What do these yes/no questions mean?", a: "They show buyers you're set up to get paid like a real business.",
    where: ["W-9: a one-page IRS form with your business name and EIN. Download it free, fill it out, sign it — done.", "Bank account: a business checking account in your business name (not your personal account). Your bank statement shows the name.", "30–45 days: bigger clients often pay 30–45 days after an invoice. Answer honestly — \"No\" is fine."],
    dontHave: "No business bank account yet? Most banks open one same day with your LLC papers and EIN. Can't wait 30–45 days? Ask us about getting paid early on approved invoices.",
    links: [{ label: "Download a W-9 (IRS)", href: "https://www.irs.gov/forms-pubs/about-form-w-9" }] },
  { q: "Do I have to pick a badge?", a: "No — they're optional. But owners and agencies often search for exactly these, so they can win you work.",
    where: ["MBE / WBE: minority- or woman-owned certification (for example through the Michigan Minority Supplier Development Council or the Great Lakes Women's Business Council).", "HUD Section 3: you hire or are owned by low-income local residents.", "Detroit-Based: your business is located in Detroit.", "Veteran-Owned: owned by a U.S. veteran."],
    dontHave: "Not certified yet but you qualify? Tap it anyway — we'll ask for the certificate later and can help you apply." },
  { q: "Who should I list as a reference?", a: "People who've paid you for good work: property managers, general contractors, business owners. Each one who vouches raises your Trust Score.",
    where: ["Best: commercial clients or GCs from the last 3 years.", "Use their work email and mobile so the link reaches them.", "A one-line job description helps (\"Replaced 12 rooftop units, 2025\")."],
    dontHave: "References are optional today — add them later from your dashboard. Bonus: every reference who opens a buyer account earns you a free month." },
  { q: "What happens after I finish?", a: "Our team reviews your info, usually in 1–2 business days. You'll get a text and email when you're approved or if anything is missing.",
    where: ["Use the mobile number you check most — job alerts come by text.", "Your contact info stays private until a customer has paid into the protected account."] },
];

// Inline "Help with this step" box shown right on each sign-up screen.
export function StepHelp({ step }: { step: number }) {
  const t = STEP_TIPS[step];
  if (!t) return null;
  return (
    <details className="group mt-5 rounded-xl border border-slate-200 bg-card p-4 text-left text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-brand"><HelpCircle className="h-4 w-4" />Help with this step: {t.q}<span className="ml-auto text-xs text-slate-400 group-open:hidden">Tap to open</span></summary>
      <TipBody t={t} />
    </details>
  );
}

function TipBody({ t }: { t: StepTip }) {
  return (
    <div className="mt-2 space-y-2 text-slate-700">
      <p>{t.a}</p>
      {t.where && <div><div className="font-bold text-navy">Where to find it</div><ul className="mt-1 space-y-1">{t.where.map((w) => <li key={w} className="flex gap-2"><span className="text-emerald-600">✓</span>{w}</li>)}</ul></div>}
      {t.dontHave && <div className="rounded-lg bg-amber-50 p-2.5"><span className="font-bold text-navy">Don&apos;t have it yet? </span>{t.dontHave}</div>}
      {t.links && <div className="flex flex-wrap gap-2">{t.links.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-brand hover:underline">{l.label} ↗</a>)}</div>}
    </div>
  );
}

const GENERAL: { t: string; body: string[] }[] = [
  { t: "How Big Pivot works", body: ["Property owners, landlords and businesses post jobs.", "Only verified contractors can quote — so you're not competing with unlicensed \"jack legs\".", "When an owner hires you, they pay up front into a protected account. You do the work, upload before/after photos, and get paid after a short inspection window."] },
  { t: "How it helps you", body: ["Steady, real jobs without paying for leads that go nowhere.", "Payment is secured before you start — no chasing invoices.", "Good reviews raise your Trust Score, which puts you at the top and lowers your fee.", "Free tools: a professional Capability Statement, insurance reminders, and weekly job alerts by text."] },
  { t: "Missing something? We'll help you get right", body: ["Keep going — you can finish signing up even if you don't have everything yet.", "When you're done, we email and text you a simple checklist of what's left and how to get each item.", "Short on time? Our Bid-Ready team does it for you: forming your LLC, W-9, insurance certificate, license lookup and bank letter.", "We can also connect you with insurance agents and with partners who pay invoices early."] },
  { t: "What to expect", body: ["Today: finish sign-up (about 10 minutes).", "1–2 business days: we review your license and insurance.", "Your references get a quick link to vouch for you.", "Once approved: you show up in search and get alerts when jobs in your trade are posted."] },
];

export function JoinHelp({ step }: { step: number }) {
  const [open, setOpen] = useState(false);
  const tip = STEP_TIPS[step];
  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed bottom-24 right-4 z-[60] flex items-center gap-1.5 rounded-full bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-xl hover:opacity-90">
        <HelpCircle className="h-4 w-4" /> Need help?
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex justify-end bg-slate-900/40" onClick={() => setOpen(false)}>
          <aside role="dialog" aria-label="Help" className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-navy">Help &amp; answers</h2>
              <button onClick={() => setOpen(false)} aria-label="Close help" className="rounded-lg p-1.5 hover:bg-card"><X className="h-5 w-5" /></button>
            </div>
            {tip && (
              <div className="mt-4 rounded-xl border-2 border-gold-bright bg-amber-50 p-4">
                <div className="text-xs font-bold uppercase text-gold">About this step</div>
                <div className="mt-1 font-bold text-slate-900">{tip.q}</div>
                <div className="text-sm"><TipBody t={tip} /></div>
              </div>
            )}
            {GENERAL.map((g) => (
              <section key={g.t} className="mt-5">
                <h3 className="font-bold text-navy">{g.t}</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">{g.body.map((b) => <li key={b} className="flex gap-2"><span className="text-emerald-600">✓</span>{b}</li>)}</ul>
              </section>
            ))}
            <section className="mt-5">
              <h3 className="font-bold text-navy">More questions</h3>
              <div className="mt-2 space-y-2">
                {STEP_TIPS.filter((_, i) => i !== step).map((t) => (
                  <details key={t.q} className="rounded-lg bg-card p-3 text-sm"><summary className="cursor-pointer font-semibold text-slate-800">{t.q}</summary><TipBody t={t} /></details>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
