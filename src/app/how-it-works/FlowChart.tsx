"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Building2, Camera, ClipboardCheck, FileSearch, Flag, HandCoins, HardHat, Landmark, Megaphone, PenLine, Search, ShieldCheck, Star, Timer, Users, Wallet, type LucideIcon } from "lucide-react";

type Step = { key: string; t: string; icon: LucideIcon; who: string; what: string; why: string; time: string; link?: { href: string; label: string } };
type Lane = { key: string; title: string; blurb: string; color: string; steps: Step[] };

const LANES: Lane[] = [
  {
    key: "buyer", title: "If you're hiring", blurb: "City departments, DHC, schools, property managers and businesses", color: "bg-brand",
    steps: [
      { key: "b1", t: "Post a scope", icon: PenLine, who: "Buyer", time: "About 3 minutes", what: "Answer 4 simple questions: what trade, where, what work, how it's paid for. We write a professional Scope of Work and estimate Detroit pricing for you.", why: "No need to know construction jargon or write a long bid document.", link: { href: "/buyer/jobs/new", label: "Try posting a scope" } },
      { key: "b2", t: "Rules spotted for you", icon: FileSearch, who: "Big Pivot (automatic)", time: "Instant", what: "If the money is federal (like HUD), we flag Davis-Bacon wages and Section 3 hiring. Big public jobs get flagged for performance bonds.", why: "Avoids compliance surprises after the job is awarded." },
      { key: "b3", t: "Matched pros alerted", icon: Megaphone, who: "Big Pivot (automatic)", time: "Instant", what: "Only verified contractors in that trade who meet every requirement get a text, email and app alert.", why: "You get quotes from qualified pros only — no cold calling." },
      { key: "b4", t: "Compare quotes", icon: Users, who: "Buyer", time: "Usually 2–3 days", what: "Quotes show price, timeline, Trust Score and tier. Phone numbers stay hidden until you hire, so everyone stays protected by escrow.", why: "Apples-to-apples comparison with built-in reputation.", link: { href: "/contractors", label: "See verified contractors" } },
      { key: "b5", t: "Fund escrow", icon: Wallet, who: "Buyer", time: "1 click", what: "Accept a quote and the money is held safely in escrow. The contractor sees it's secured; contact details unlock.", why: "Contractors start with confidence; you keep control until the work is done.", link: { href: "/checkout/demo", label: "See escrow checkout" } },
    ],
  },
  {
    key: "contractor", title: "If you're a contractor", blurb: "Licensed Detroit skilled trades", color: "bg-gold",
    steps: [
      { key: "c1", t: "Get verified", icon: ClipboardCheck, who: "Contractor", time: "About 15 minutes to apply", what: "Show you're a real, insured business: LLC or Corp, EIN, W-9, matching bank account, Michigan LARA license and $1M liability insurance.", why: "This \"No Jack Legs\" gate is why buyers trust everyone on the platform.", link: { href: "/contractor/onboarding", label: "Start verification" } },
      { key: "c2", t: "References confirm you", icon: ShieldCheck, who: "Your past clients", time: "1–3 days", what: "Your 3–5 references click a link to vouch for your work. They can also open a free buyer account.", why: "Raises your Trust Score — and grows the network." },
      { key: "c3", t: "Find work", icon: Search, who: "Contractor", time: "Every week", what: "See City of Detroit and DHC solicitations plus private scopes in your trade. Get a Monday \"bid drop\" text with what's new.", why: "One place for public and private opportunities.", link: { href: "/bids", label: "Open the Bid Board" } },
      { key: "c4", t: "Quote or bid", icon: Landmark, who: "Contractor", time: "Minutes", what: "Quote buyer scopes in-app, or click \"Assemble Bid Packet\" to download a submission-ready PDF for City/DHC portals. Prime GCs can team up with certified subs.", why: "Paperwork that used to take a day now takes a click." },
      { key: "c5", t: "Climb the ladder", icon: Star, who: "Contractor", time: "Ongoing", what: "Fast replies, good reviews and zero disputes raise your Trust Score: Verified Pro → Gold Standard → Municipal Elite (lower fees, top placement).", why: "Rewards the best pros with more work and better terms.", link: { href: "/contractor", label: "See a contractor dashboard" } },
    ],
  },
  {
    key: "money", title: "How the money is protected", blurb: "Escrow — the same for every job", color: "bg-navy",
    steps: [
      { key: "m1", t: "Work gets done", icon: HardHat, who: "Contractor", time: "Per the job", what: "The contractor does the work, knowing payment is already secured.", why: "No chasing invoices." },
      { key: "m2", t: "Photo proof", icon: Camera, who: "Contractor", time: "2 minutes", what: "Upload before and after photos. They're time-stamped automatically.", why: "Clear evidence for everyone, no site visit needed to start the clock." },
      { key: "m3", t: "7-day inspection", icon: Timer, who: "Buyer", time: "Up to 7 days", what: "The buyer checks the work and can approve early with a star rating.", why: "Time to make sure it's right." },
      { key: "m4", t: "Flag an issue (if needed)", icon: Flag, who: "Buyer → both sides", time: "72-hour response window", what: "Payment freezes. Both sides add their side of the story; Big Pivot reviews a summary and decides: release, split or refund.", why: "Fair, documented, and no phone tag." },
      { key: "m5", t: "Automatic payout", icon: HandCoins, who: "Big Pivot (automatic)", time: "Instant", what: "On approval — or after 7 days with no issue — the contractor is paid and the platform fee is kept. 4–5 star jobs become a shareable Detroit spotlight.", why: "Everyone knows exactly when money moves.", link: { href: "/showcase", label: "See finished jobs" } },
    ],
  },
];

export function FlowChart() {
  const [sel, setSel] = useState<Step>(LANES[0].steps[0]);
  const lane = LANES.find((l) => l.steps.some((s) => s.key === sel.key))!;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="section-title">How Big Pivot Works</h1>
      <p className="text-slate-600">Click any box to see what happens, who does it and why it matters.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {LANES.map((l) => (
            <section key={l.key} className="rounded-2xl border border-slate-200 bg-card p-4">
              <div className="flex items-center gap-2">
                <span className={`h-3 w-3 rounded-full ${l.color}`} />
                <h2 className="font-bold text-navy">{l.title}</h2>
                <span className="text-xs text-slate-500">· {l.blurb}</span>
              </div>
              <ol className="mt-3 flex flex-col items-stretch gap-1 md:flex-row md:items-center">
                {l.steps.map((s, i) => {
                  const active = sel.key === s.key;
                  return (
                    <li key={s.key} className="flex flex-1 flex-col items-center md:flex-row">
                      <button onClick={() => setSel(s)} aria-pressed={active}
                        className={`w-full rounded-xl border-2 p-3 text-left transition md:min-h-[96px] ${active ? "border-brand bg-white shadow-lg" : "border-transparent bg-white hover:border-brand/40"}`}>
                        <span className="flex items-center gap-2"><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${l.color}`}>{i + 1}</span><s.icon className="h-4 w-4 text-brand" /></span>
                        <span className="mt-1.5 block text-sm font-bold text-slate-900">{s.t}</span>
                        <span className="block text-[11px] text-slate-500">{s.who}</span>
                      </button>
                      {i < l.steps.length - 1 && <><ArrowRight className="mx-1 hidden h-4 w-4 shrink-0 text-slate-400 md:block" /><ArrowDown className="my-0.5 h-4 w-4 text-slate-400 md:hidden" /></>}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>

        <aside className="h-fit rounded-2xl border-2 border-brand bg-white p-5 shadow-xl lg:sticky lg:top-24" aria-live="polite">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{lane.title}</div>
          <h3 className="mt-1 flex items-center gap-2 text-xl font-extrabold text-navy"><sel.icon className="h-6 w-6 text-gold" /> {sel.t}</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="label">What happens</dt><dd className="text-slate-800">{sel.what}</dd></div>
            <div><dt className="label">Why it matters</dt><dd className="text-slate-800">{sel.why}</dd></div>
            <div className="grid grid-cols-2 gap-3">
              <div><dt className="label">Who</dt><dd className="font-semibold text-slate-900">{sel.who}</dd></div>
              <div><dt className="label">How long</dt><dd className="font-semibold text-slate-900">{sel.time}</dd></div>
            </div>
          </dl>
          {sel.link && <Link href={sel.link.href} className="btn-primary mt-5 w-full">{sel.link.label} →</Link>}
          <div className="mt-4 flex justify-between text-xs">
            {(() => {
              const all = LANES.flatMap((l) => l.steps);
              const i = all.findIndex((s) => s.key === sel.key);
              return (
                <>
                  <button disabled={i === 0} onClick={() => setSel(all[i - 1])} className="font-semibold text-brand disabled:opacity-30">← Previous step</button>
                  <button disabled={i === all.length - 1} onClick={() => setSel(all[i + 1])} className="font-semibold text-brand disabled:opacity-30">Next step →</button>
                </>
              );
            })()}
          </div>
        </aside>
      </div>
      <p className="mt-6 text-sm text-slate-500"><Building2 className="mr-1 inline h-4 w-4" /> Want every page listed? See the <Link href="/sitemap" className="font-semibold text-brand underline">site map</Link>.</p>
    </div>
  );
}
