import Link from "next/link";
import { Explainer } from "@/components/easy/EasyMode";
import { ArrowRight, BadgeCheck, Building2, ClipboardCheck, HandCoins, Hammer, Landmark, School, Search, ShieldCheck, Timer, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getFeeSettings } from "@/lib/settings";
import { PRICING, usd } from "@/lib/fees";

export const metadata = { title: "At a Glance · Big Pivot" };

// The 30,000-foot view: the whole marketplace on one screen.
export default async function Overview() {
  const [verified, openBids, openJobs, released, fees] = await Promise.all([
    prisma.contractorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    prisma.municipalBidDigest.count({ where: { closeDate: { gte: new Date() } } }),
    prisma.jobPosting.count({ where: { status: "OPEN" } }),
    prisma.escrowTransaction.findMany({ where: { status: "RELEASED" }, select: { netPayoutAmount: true } }),
    getFeeSettings(),
  ]);
  const paid = released.reduce((s, e) => s + e.netPayoutAmount, 0);
  const steps = [
    { i: ClipboardCheck, t: "Get verified", d: "LLC/Corp, EIN, W-9, bank match, LARA, $1M GL" },
    { i: Search, t: "Get matched", d: "City, DHC, school & commercial scopes" },
    { i: Wallet, t: "Buyer funds escrow", d: "Money is secured before work starts" },
    { i: Hammer, t: "Work + photo proof", d: "Before/after photos, timestamped" },
    { i: Timer, t: `${fees.inspectionDays}-day inspection`, d: "Approve, or flag an issue" },
    { i: HandCoins, t: "Automatic payout", d: "Contractor paid, platform fee kept" },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">Big Pivot at a Glance</h1>
          <p className="text-sm text-slate-600">Detroit&apos;s pre-vetted contractor marketplace for public and commercial work — on one screen.</p>
        </div>
        <Link href="/" className="text-sm font-semibold text-brand">Full home page →</Link>
      </div>

      <Explainer title="The 30-second version">Top row = live numbers. Middle = the 6 steps every job follows. Bottom = who uses it, why they trust it, and how the business earns money. Click any button at the bottom to dig deeper.</Explainer>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { l: "Verified contractors", v: String(verified) },
          { l: "Open City/DHC bids", v: String(openBids) },
          { l: "Open buyer scopes", v: String(openJobs) },
          { l: "Paid to contractors", v: usd(paid) },
        ].map((k) => <div key={k.l} className="rounded-xl bg-navy p-3 text-white"><div className="text-2xl font-extrabold">{k.v}</div><div className="text-xs text-blue-100">{k.l}</div></div>)}
      </div>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-card p-4">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">How it works</h2>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {steps.map((s, n) => (
            <li key={s.t} className="relative rounded-lg bg-white p-3">
              <div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n + 1}</span><s.i className="h-4 w-4 text-gold" /></div>
              <div className="mt-1.5 text-sm font-bold text-slate-900">{s.t}</div>
              <div className="text-xs text-slate-600">{s.d}</div>
              {n < steps.length - 1 && <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-300 lg:block" />}
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Who it serves</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {[
              { i: Landmark, t: "City of Detroit", d: "Bonded, prevailing-wage crews" },
              { i: Building2, t: "Detroit Housing Commission", d: "HUD Section 3 & Capital Fund ready" },
              { i: School, t: "School districts", d: "Facilities, HVAC, grounds" },
              { i: Users, t: "Property managers & commercial", d: "Unit turns, TI, emergency work" },
            ].map((x) => <li key={x.t} className="flex items-start gap-2"><x.i className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span><b className="text-slate-900">{x.t}</b> — <span className="text-slate-600">{x.d}</span></span></li>)}
          </ul>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Why buyers trust it</h2>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
            {["No sole proprietors — LLC or Corp only", "EIN, W-9 (Rev. 3-2024) and bank name verified", "Michigan LARA license + $1M General Liability", "Escrow with photo-verified completion", "Verified references and Trust Scores"].map((t) => <li key={t} className="flex gap-2"><BadgeCheck className="h-4 w-4 shrink-0 text-gold" />{t}</li>)}
          </ul>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">How it makes money</h2>
          <table className="mt-2 w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {[
                ["Escrow fee", `${fees.standardFeePct}% under ${usd(fees.threshold)} · ${fees.largeFeePct}% above`],
                ["Contractor membership", `${usd(PRICING.subscriptionMonthly)}/mo (60 days free with BIGPIVOT60)`],
                ["Capability Statement", usd(PRICING.capabilityStatement)],
                ["Bid-Ready concierge", `${usd(PRICING.conciergeOrganized)} – ${usd(PRICING.conciergeDisorganized)}`],
                ["Invoice factoring referral", `${PRICING.factoringReferralPct}%`],
                ["Big Pivot Workshop", `${usd(PRICING.workshop.POWER)} – ${usd(PRICING.workshop.VIP)}`],
              ].map(([k, v]) => <tr key={k}><td className="py-1 text-slate-600">{k}</td><td className="py-1 text-right font-semibold text-slate-900">{v}</td></tr>)}
            </tbody>
          </table>
        </section>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/contractors" className="btn-primary"><ShieldCheck className="h-4 w-4" /> See verified contractors</Link>
        <Link href="/bids" className="btn-secondary">Live bid board</Link>
        <Link href="/trust-ledger" className="btn-secondary">Trust Ledger</Link>
        <Link href="/buyer/jobs/new" className="btn-gold">Post a scope</Link>
      </div>
    </div>
  );
}
