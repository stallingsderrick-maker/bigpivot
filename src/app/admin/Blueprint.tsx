"use client";

import { useState } from "react";
import { AlertTriangle, ArrowDown, ArrowRight, BadgeCheck, Bot, Building2, CheckCircle2, CircleDashed, ClipboardCheck, FileSearch, Gavel, GraduationCap, HandCoins, Handshake, HardHat, Landmark, Megaphone, Scale, ShieldCheck, Star, Users, Wallet, XCircle, Zap, type LucideIcon } from "lucide-react";
import { Explainer } from "@/components/easy/EasyMode";

export type BlueprintProps = {
  fees: { standardFeePct: number; largeFeePct: number; threshold: number; inspectionDays: number };
  subscription: number;
  counts: { verified: number; pending: number; buyers: number; jobs: number; escrows: number };
  integrations: { ai: boolean; github: boolean; stripe: "off" | "test" | "live" };
};

type Status = "LIVE" | "DEMO" | "MISSING";
type Sys = { key: string; t: string; icon: LucideIcon; what: string; inputs: string[]; outputs: string[]; status: Status; statusNote: string; partner?: string; score: number; risk: string };
type Stage = { key: string; title: string; color: string; systems: Sys[] };

const STATUS: Record<Status, { l: string; c: string; i: LucideIcon }> = {
  LIVE: { l: "Working now", c: "bg-emerald-100 text-emerald-800", i: CheckCircle2 },
  DEMO: { l: "Demo / simulated", c: "bg-amber-100 text-amber-800", i: CircleDashed },
  MISSING: { l: "Not built yet", c: "bg-red-100 text-red-800", i: XCircle },
};

function stages(p: BlueprintProps): Stage[] {
  const f = p.fees;
  return [
    {
      key: "attract", title: "1 · Attract", color: "bg-gold",
      systems: [
        { key: "workshop", t: "Workshop & outreach", icon: GraduationCap, what: "Big Pivot Workshops, social posts and word of mouth bring Detroit contractors in. QR check-in gives attendees a 60-day free trial.", inputs: ["Event venue & date", "Ticket tiers (Power / Elite / VIP)", "Marketing posts"], outputs: ["Registered contractors", "Trial accounts", "Workshop revenue"], status: "LIVE", statusNote: "Registration and QR check-in work. Ticket payments are simulated until Stripe is connected.", partner: "Stripe (payments)", score: 80, risk: "Needs Derrick/Regina's network to fill seats — the tech is the easy part." },
        { key: "refs", t: "References & referrals", icon: Handshake, what: "Each contractor's 3–5 references get a link to vouch for them — and are invited to post work. Contractors earn free months for bringing peers.", inputs: ["Reference names & emails from contractors"], outputs: ["Verified past performance", "New buyer accounts", "Referral credits"], status: "DEMO", statusNote: "Links, ledger and rewards work. Emails/texts are simulated until an email & SMS service is connected.", partner: "Email (e.g. Postmark/Resend) + SMS (e.g. Twilio)", score: 70, risk: "References often ignore emails — follow-up texts and calls matter." },
      ],
    },
    {
      key: "verify", title: "2 · Verify", color: "bg-navy",
      systems: [
        { key: "gate", t: "\"No Jack Legs\" gate", icon: ClipboardCheck, what: "Contractors upload LLC/Corp papers, EIN, W-9, bank match, Michigan LARA license and $1M insurance. Every box must be green before they show up publicly.", inputs: ["Business documents", "License number", "Insurance certificate (ACORD 25)", "Bank account name"], outputs: ["VERIFIED status", "Public profile", "Right to bid"], status: "DEMO", statusNote: "Checklist, review queue and approvals work. Document checks are done by a person (Regina); LARA lookup, bank match and file storage are not automated yet.", partner: "Bank verification (Stripe or Plaid), secure file storage, LARA public lookup", score: 75, risk: "Manual review takes staff time — about 15–30 min per contractor until automated." },
        { key: "coi", t: "Insurance & sub COI vault", icon: ShieldCheck, what: "Tracks insurance expiry for contractors and their subcontractors. Sends renewal reminders and auto-pauses expired contractors.", inputs: ["Insurance certificates", "Expiry dates"], outputs: ["Reminders", "Auto-pause on expiry", "Coverage reports for buyers"], status: "LIVE", statusNote: "Tracking and automation work. Certificates are entered by hand, not read from PDFs.", partner: "Insurance brokers (referral partners)", score: 80, risk: "Low — buyers value this a lot." },
      ],
    },
    {
      key: "match", title: "3 · Match", color: "bg-brand",
      systems: [
        { key: "scope", t: "Scope wizard & estimator", icon: FileSearch, what: "Buyers answer 4 questions; Big Pivot writes the scope, flags Davis-Bacon / Section 3 / bonding rules and estimates Detroit pricing.", inputs: ["Trade, building, work, funding source"], outputs: ["Written scope of work", "Price range", "Alerts to matching pros"], status: "LIVE", statusNote: `Works now${p.integrations.ai ? " with Claude writing scopes" : ""}. Price ranges are rough built-in estimates, not live market data.`, score: 75, risk: "Estimates need checking against real Detroit bids over time." },
        { key: "bids", t: "Bid board & City/DHC feed", icon: Landmark, what: "Shows City of Detroit / DHC solicitations next to private scopes, with one-click bid packet PDFs for the City's own portal.", inputs: ["City/DHC solicitations", "Private buyer scopes"], outputs: ["Matched opportunities", "Monday bid-drop texts", "Bid packet PDFs"], status: "DEMO", statusNote: "Board and bid packets work. City bids are sample data — real ones can be pasted in by CSV; an automatic feed needs permission or a data source.", partner: "City supplier portal access / data feed", score: 55, risk: "Contractors still submit gov bids on the City's portal — Big Pivot prepares, it doesn't replace procurement." },
        { key: "quotes", t: "Quotes & matching", icon: Users, what: "Verified pros quote private jobs in-app. Contact details stay hidden until the buyer funds the job, so the deal stays on the platform.", inputs: ["Quotes (price, timeline)", "Trust Score"], outputs: ["Side-by-side comparison", "Hire decision"], status: "LIVE", statusNote: "Quoting, masking and comparison all work.", score: 65, risk: "Chicken-and-egg: buyers come when there are pros, pros stay when there is work." },
      ],
    },
    {
      key: "pay", title: "4 · Pay", color: "bg-emerald-600",
      systems: [
        { key: "escrow", t: "Protected payment (escrow)", icon: Wallet, what: `Buyer funds the job up front; money is held until the work is approved or ${f.inspectionDays} days pass with no issue.`, inputs: ["Buyer card / bank (ACH) payment"], outputs: ["Secured funds", "Contractor confidence", "Unlocked contact info"], status: p.integrations.stripe === "off" ? "DEMO" : "LIVE", statusNote: p.integrations.stripe === "off" ? "Full flow works with fake money. Turns real as soon as the Stripe key is added." : p.integrations.stripe === "test" ? "Stripe connected in TEST mode — use test card 4242 4242 4242 4242." : "Stripe LIVE — real payments are held and released.", partner: "Stripe Connect (holds funds through its partner banks)", score: 60, risk: "Works for property managers, businesses and homeowners. Government buyers will NOT prepay into escrow — they pay contractors directly on Net-30/45." },
        { key: "disputes", t: "Disputes", icon: Scale, what: "Buyer can flag an issue; payment freezes; both sides submit evidence; admin decides release, split or refund.", inputs: ["Photos", "Both sides' statements"], outputs: ["Decision", "Payment released / split / refunded"], status: "LIVE", statusNote: "Works end to end (with demo money).", score: 70, risk: "Needs clear written rules in the Terms of Service." },
        { key: "payout", t: "Payout & fees", icon: HandCoins, what: `Contractor is paid minus the platform fee: ${f.standardFeePct}% under $${f.threshold.toLocaleString()}, ${f.largeFeePct}% at or above.`, inputs: ["Approved job"], outputs: ["Contractor payout", "Big Pivot revenue", "Showcase post for 4–5★ jobs"], status: p.integrations.stripe === "off" ? "DEMO" : "LIVE", statusNote: p.integrations.stripe === "off" ? "Calculated correctly; actual transfers start once Stripe is connected." : "Released payments are sent to each contractor's bank through Stripe Connect (they set up payouts once from their dashboard).", partner: "Stripe Connect + Big Pivot business bank account", score: 65, risk: "Card fees (~3%) eat into a 5% fee on large jobs — push ACH for big payments." },
      ],
    },
    {
      key: "run", title: "5 · Grow & run", color: "bg-slate-600",
      systems: [
        { key: "trust", t: "Trust Score, tiers & showcase", icon: Star, what: "Fast replies, good reviews and no disputes move pros up: Verified Pro → Gold Standard → Municipal Elite. Great jobs become shareable posts.", inputs: ["Reviews", "Response times", "Disputes"], outputs: ["Rankings", "Lower fees for top pros", "Public trust ledger"], status: "LIVE", statusNote: "Works now.", score: 75, risk: "Low." },
        { key: "auto", t: "Automations & alerts", icon: Zap, what: "Runs every 5 minutes: releases payments, insurance reminders, compliance nudges, bid drops, trial conversions, dispute routing.", inputs: ["Database events", "Schedules"], outputs: ["Emails / texts / in-app alerts", "Status changes"], status: "DEMO", statusNote: "Engine runs for real; emails and texts are logged, not actually sent, until a provider is connected.", partner: "Email + SMS provider", score: 75, risk: "Low once messages really send." },
        { key: "admin", t: "Admin & Co-Pilot", icon: Bot, what: "Admin Dashboard for Derrick and Regina; Co-Pilot answers questions about live data and prepares 1-click actions.", inputs: ["Admin decisions", "Questions"], outputs: ["Approvals", "Reports", "Change requests"], status: p.integrations.ai ? "LIVE" : "DEMO", statusNote: p.integrations.ai ? `Claude connected.${p.integrations.github ? "" : " Code-change requests to GitHub not connected yet."}` : "Running on the built-in demo brain until the Claude key is set.", partner: "Anthropic (Claude) key, optional GitHub token", score: 80, risk: "Low." },
      ],
    },
  ];
}

const PARTNERS: { q: string; a: string; need: "YES" | "SOON" | "LATER" | "NO"; icon: LucideIcon }[] = [
  { icon: Landmark, q: "Do we need a bank?", need: "YES", a: "Yes — but only a normal business checking account for Big Pivot's own money. We don't need a bank partnership to hold job money: Stripe Connect holds and moves funds through its own partner banks. Contractors keep their own business accounts (that's part of the gate)." },
  { icon: Wallet, q: "Do we need a payment company?", need: "YES", a: "Yes — Stripe Connect. It handles cards and ACH, holds funds until release, pays contractors, and does tax forms (1099-K). Cost is roughly 2.9% + 30¢ per card payment or under 1% for ACH, plus small per-payout fees. This is the #1 thing to turn on to make real money flow." },
  { icon: HandCoins, q: "Do we need factoring people?", need: "SOON", a: "Very useful, not required on day one. Government and big property managers pay on Net-30/45/60, but small contractors need cash for payroll and materials now. A factoring or invoice-financing partner can advance ~80–95% of an approved invoice. Big Pivot can earn a referral fee and it makes contractors far more able to take City/DHC work. Detroit CDFIs (community lenders) are worth calling too." },
  { icon: ShieldCheck, q: "Do we need surety bond partners?", need: "SOON", a: "Yes for public work. Larger City/DHC contracts often require bid, performance and payment bonds. A surety broker partner helps contractors qualify — another referral-fee stream and a big reason contractors would pay for Bid-Ready help." },
  { icon: BadgeCheck, q: "Do we need insurance partners?", need: "SOON", a: "Helpful. Many contractors fail the gate on the $1M liability policy. An insurance broker partner can quote them quickly (referral fee). Big Pivot itself should also carry general liability and tech/E&O insurance before handling real money." },
  { icon: Gavel, q: "Do we need a lawyer?", need: "YES", a: "Yes, once, before real money: Terms of Service, contractor and buyer agreements, the no-going-around-the-platform clause, privacy policy, and confirming how 'escrow' is described (holding other people's money has rules — using Stripe Connect usually covers it, but a lawyer should confirm and may suggest calling it 'payment protection')." },
  { icon: Building2, q: "Do we need the City / DHC to sign up?", need: "LATER", a: "No contract with them is needed to launch. Big Pivot helps contractors win their bids (readiness, packets, bonds, insurance). Formal relationships — supplier fairs, Section 3 programs, data feeds — make it much stronger later." },
  { icon: Megaphone, q: "Do we need email & text services?", need: "YES", a: "Yes — cheap (about $20–50/month to start). Today every alert is logged but not delivered. Once an account exists, Claude wires it in." },
  { icon: HardHat, q: "Do we need staff?", need: "SOON", a: "Someone (Regina) to review contractor packets and handle disputes — about 15–30 minutes per contractor at first. Automations cover reminders, payouts and nudges." },
];

const NEXT: { t: string; who: string; cost: string; when: "Now" | "Before launch" | "Later" }[] = [
  { t: "Open a Stripe account and connect it (Claude wires the code)", who: "Derrick → Claude", cost: "Free; fees per payment", when: "Now" },
  { t: "Big Pivot business checking account", who: "Derrick", cost: "$0–15/mo", when: "Now" },
  { t: "Email + SMS accounts so alerts actually send", who: "Derrick → Claude", cost: "~$20–50/mo", when: "Now" },
  { t: "Secure document storage for W-9s / insurance PDFs", who: "Claude", cost: "~$5/mo", when: "Now" },
  { t: "Lawyer: Terms, agreements, payment wording", who: "Derrick", cost: "~$1.5k–5k one time", when: "Before launch" },
  { t: "Sign up 20–30 founding contractors (workshop)", who: "Derrick + Regina", cost: "Event costs", when: "Before launch" },
  { t: "Line up 2–3 pilot buyers (e.g. a property manager)", who: "Derrick + Regina", cost: "—", when: "Before launch" },
  { t: "Insurance for Big Pivot (GL + tech E&O)", who: "Derrick", cost: "~$75–200/mo", when: "Before launch" },
  { t: "Turn off DEMO_MODE and remove sample data", who: "Claude", cost: "—", when: "Before launch" },
  { t: "Factoring, surety and insurance-broker referral partners", who: "Derrick", cost: "Earns referral fees", when: "Later" },
  { t: "Automatic LARA license checks and bank verification", who: "Claude", cost: "Small per-check fees", when: "Later" },
  { t: "Real City/DHC bid feed", who: "Derrick (access) → Claude", cost: "—", when: "Later" },
];

const AREAS: { t: string; w: number; s: number; why: string }[] = [
  { t: "Contractor readiness (verification, Bid-Ready, workshop, capability statements)", w: 3, s: 80, why: "Real pain, people already pay consultants for this, and it earns money even before there are many buyers." },
  { t: "Private marketplace (property managers, commercial, homeowners)", w: 3, s: 60, why: "Proven model (Thumbtack/Angi), payment protection is a strong pitch. Hardest part is getting enough buyers and pros at the same time." },
  { t: "Government / DHC work", w: 2, s: 45, why: "Big Pivot can't replace City procurement and governments won't pay through the platform. Value is preparing and matching contractors — real, but revenue comes from contractors, not escrow fees." },
  { t: "Technology", w: 2, s: 75, why: "Most of the product is built and working. Missing: real payments, real email/SMS, document storage, a security review." },
  { t: "Money model", w: 2, s: 60, why: "Several revenue streams. Subscriptions only stick if contractors get work; fees on big jobs are thin after card costs." },
  { t: "Operations & legal", w: 2, s: 50, why: "Needs a lawyer, insurance and staff time for reviews before handling real money." },
];

export function Blueprint(p: BlueprintProps) {
  const st = stages(p);
  const all = st.flatMap((s) => s.systems);
  const [sel, setSel] = useState<Sys>(all[0]);
  const overall = Math.round(AREAS.reduce((a, x) => a + x.w * x.s, 0) / AREAS.reduce((a, x) => a + x.w, 0));
  const live = all.filter((s) => s.status === "LIVE").length;
  const monthlyCosts = 300;
  const breakEven = p.subscription > 0 ? Math.ceil(monthlyCosts / p.subscription) : null;
  const S = STATUS[sel.status];

  return (
    <div className="space-y-8">
      <Explainer title="What this tab is">A one-page blueprint of the whole business: every system, what goes in and comes out, what already works, which partners we still need, and an honest score of how realistic it is.</Explainer>

      {/* Score */}
      <section className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="rounded-2xl bg-navy p-5 text-white">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/70">How realistic is Big Pivot?</div>
          <div className="mt-1 text-5xl font-extrabold">{overall}%</div>
          <p className="mt-2 text-sm text-white/85">Realistic — <b>if</b> it launches contractor-first (readiness + workshop) and adds private buyers next. Government work is the long game.</p>
          <div className="mt-3 text-xs text-white/70">{live} of {all.length} systems working for real · {p.counts.verified} verified contractors · {p.counts.buyers} buyers</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-sm font-bold text-navy">Score by area</div>
          <ul className="mt-3 space-y-3">
            {AREAS.map((a) => (
              <li key={a.t}>
                <div className="flex justify-between text-sm"><span className="font-semibold text-slate-800">{a.t}</span><span className="font-bold text-navy">{a.s}%</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${a.s >= 70 ? "bg-emerald-500" : a.s >= 55 ? "bg-gold-bright" : "bg-red-500"}`} style={{ width: `${a.s}%` }} /></div>
                <p className="mt-1 text-xs text-slate-500">{a.why}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
        <div><b>The most important thing to know:</b> the City and DHC will keep buying through their own systems and paying contractors directly. So Big Pivot&apos;s money from government work comes from <b>contractors</b> (subscriptions, Bid-Ready, capability statements, workshops, partner referrals) — while escrow fees come from <b>private</b> buyers like property managers, businesses and homeowners.</div>
      </div>

      {/* Flow chart */}
      <section>
        <h2 className="text-lg font-bold text-navy">How everything flows</h2>
        <p className="text-sm text-slate-600">Click any box to see what goes in, what comes out, whether it works today and what partner it needs.</p>
        <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
            {st.map((s, i) => (
              <div key={s.key} className="flex flex-1 flex-col items-center lg:flex-row lg:items-stretch">
                <div className="w-full flex-1 rounded-2xl border border-slate-200 bg-card p-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-navy"><span className={`h-2.5 w-2.5 rounded-full ${s.color}`} />{s.title}</div>
                  <div className="mt-2 space-y-2">
                    {s.systems.map((x) => {
                      const XS = STATUS[x.status];
                      return (
                        <button key={x.key} onClick={() => setSel(x)} aria-pressed={sel.key === x.key}
                          className={`w-full rounded-xl border-2 bg-white p-2.5 text-left transition ${sel.key === x.key ? "border-brand shadow-lg" : "border-transparent hover:border-brand/40"}`}>
                          <span className="flex items-start gap-1.5"><x.icon className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span className="text-sm font-bold text-slate-900">{x.t}</span></span>
                          <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${XS.c}`}><XS.i className="h-3 w-3" />{XS.l}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {i < st.length - 1 && <><ArrowRight className="mx-1 hidden h-5 w-5 shrink-0 self-center text-slate-400 lg:block" /><ArrowDown className="my-1 h-5 w-5 text-slate-400 lg:hidden" /></>}
              </div>
            ))}
          </div>
          <aside className="rounded-2xl border-2 border-brand bg-white p-5" aria-live="polite">
            <div className="flex items-center gap-2"><sel.icon className="h-6 w-6 text-brand" /><h3 className="text-lg font-bold text-navy">{sel.t}</h3></div>
            <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${S.c}`}><S.i className="h-3.5 w-3.5" />{S.l}</span>
            <p className="mt-3 text-sm text-slate-700">{sel.what}</p>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><div className="label">Inputs</div><ul className="list-disc pl-4 text-slate-700">{sel.inputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
              <div><div className="label">Outputs</div><ul className="list-disc pl-4 text-slate-700">{sel.outputs.map((x) => <li key={x}>{x}</li>)}</ul></div>
            </div>
            <div className="mt-3 text-sm"><div className="label">Today</div><p className="text-slate-700">{sel.statusNote}</p></div>
            {sel.partner && <div className="mt-3 text-sm"><div className="label">Partner / service needed</div><p className="text-slate-700">{sel.partner}</p></div>}
            <div className="mt-3 text-sm"><div className="label">Watch out for</div><p className="text-slate-700">{sel.risk}</p></div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-card p-2 text-sm"><span className="font-semibold text-slate-700">Realistic</span><span className="font-extrabold text-navy">{sel.score}%</span></div>
          </aside>
        </div>
      </section>

      {/* Money flow */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-navy">Where the money comes from</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-card p-4 text-sm">
            <div className="font-bold text-slate-900">Private job (property manager, business, homeowner)</div>
            <ol className="mt-2 space-y-1 text-slate-700">
              <li>1. Buyer pays the job amount → Stripe holds it</li>
              <li>2. Contractor does the work → uploads photos</li>
              <li>3. {p.fees.inspectionDays}-day inspection → approve or flag</li>
              <li>4. Contractor gets paid minus {p.fees.standardFeePct}% (or {p.fees.largeFeePct}% on jobs ${p.fees.threshold.toLocaleString()}+)</li>
            </ol>
          </div>
          <div className="rounded-xl bg-card p-4 text-sm">
            <div className="font-bold text-slate-900">Government job (City of Detroit, DHC)</div>
            <ol className="mt-2 space-y-1 text-slate-700">
              <li>1. Contractor pays Big Pivot to get ready (subscription ${p.subscription}/mo, Bid-Ready, capability statement, workshop)</li>
              <li>2. Big Pivot finds the bid and builds the packet</li>
              <li>3. Contractor submits on the City&apos;s portal and wins</li>
              <li>4. City pays the contractor directly (Net-30/45) — a factoring partner can advance the cash; Big Pivot earns a referral fee</li>
            </ol>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-600">Rough running costs today: about <b>${monthlyCosts}/month</b> (hosting, AI, email/SMS, insurance — not counting people).{breakEven && <> That&apos;s covered by about <b>{breakEven} paying contractors</b> at ${p.subscription}/mo.</>}</p>
      </section>

      {/* Partners */}
      <section>
        <h2 className="text-lg font-bold text-navy">Do we need…?</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PARTNERS.map((x) => (
            <div key={x.q} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-slate-900"><x.icon className="h-5 w-5 text-brand" />{x.q}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${x.need === "YES" ? "bg-emerald-100 text-emerald-800" : x.need === "SOON" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{x.need === "YES" ? "Yes" : x.need === "SOON" ? "Soon" : x.need === "LATER" ? "Later" : "No"}</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">{x.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Next */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-navy">What else we need to make it real</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">When</th><th>What</th><th>Who</th><th>Approx. cost</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {NEXT.map((n) => (
                <tr key={n.t}>
                  <td className="py-2"><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${n.when === "Now" ? "bg-emerald-100 text-emerald-800" : n.when === "Before launch" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{n.when}</span></td>
                  <td className="font-medium text-slate-800">{n.t}</td>
                  <td className="text-slate-600">{n.who}</td>
                  <td className="text-slate-600">{n.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">Costs are rough estimates to plan with, not quotes. This is a planning guide, not legal or financial advice.</p>
      </section>
    </div>
  );
}
