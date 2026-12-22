"use client";

import { useState } from "react";
import { HelpCircle, X } from "lucide-react";

// Tips for the step the contractor is on (same order as the steps in JoinFlow).
export const STEP_TIPS: { q: string; a: string }[] = [
  { q: "Is this free?", a: "Signing up is free, and your first 60 days of membership are free with the code that's already applied. You only pay a small fee when you get paid for a job through Big Pivot." },
  { q: "Why pick one trade?", a: "It's how we send you the right jobs. You can add more trades later from your dashboard." },
  { q: "Why do you need an LLC or corporation?", a: "Owners and property managers want to hire real, insured businesses — it protects them and you. If you're a sole proprietor, keep going; our Bid-Ready team can help you form an LLC." },
  { q: "Is my tax ID safe?", a: "Yes. We only keep the last 4 digits of your EIN, and it's never shown to anyone. Don't have an EIN? You can get one free in about 10 minutes at irs.gov (search \"apply for EIN\")." },
  { q: "Where do I find my license number?", a: "It's on your Michigan LARA license card or certificate. You can also look it up on the LARA website. Skip it for now if you need to — we'll remind you." },
  { q: "What insurance do I need?", a: "General liability of at least $1 million. Ask your insurance agent for a \"certificate of insurance\" (it's called an ACORD 25 form) — they can email it the same day, usually for free." },
  { q: "What's a W-9 and why 30–45 days?", a: "A W-9 is a one-page IRS form with your business name and tax ID — download it free at irs.gov. Some bigger clients pay 30–45 days after an invoice; if that's hard for you, ask us about getting paid early." },
  { q: "Do I have to pick a badge?", a: "No. But if you're minority-, woman- or veteran-owned, Detroit-based, or Section 3, owners and agencies often look for exactly that. It can win you work." },
  { q: "Who should I list as a reference?", a: "Past clients, property managers or general contractors you've done good work for. They get a short link to confirm it. Each one raises your Trust Score. You can add them later." },
  { q: "What happens after I finish?", a: "Our team reviews your info (usually 1–2 business days). You'll get a text and email when you're approved or if anything is missing." },
];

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
                <p className="mt-1 text-sm text-slate-700">{tip.a}</p>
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
                  <details key={t.q} className="rounded-lg bg-card p-3 text-sm"><summary className="cursor-pointer font-semibold text-slate-800">{t.q}</summary><p className="mt-1 text-slate-700">{t.a}</p></details>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
