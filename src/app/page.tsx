import Link from "next/link";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { Explainer } from "@/components/easy/EasyMode";
import {
  ArrowRight, BadgeCheck, Building2, FileCheck2, HardHat, Home as HomeIcon, Landmark, ShieldCheck, Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PRICING } from "@/lib/fees";
import { FLOWS } from "@/components/ProcessSteps";
import { getFeeSettings } from "@/lib/settings";

const GATE = [
  { icon: Building2, t: "LLC or Corp only", d: "No sole proprietors. Real entities with real accountability." },
  { icon: FileCheck2, t: "EIN + W-9 (Rev. 3-2024)", d: "Current-revision W-9 on file. EINs are stored masked — never public." },
  { icon: Landmark, t: "Business bank match", d: "Business account name must match the legal or DBA name." },
  { icon: BadgeCheck, t: "Michigan LARA license", d: "Trade license verified against the state LARA registry." },
  { icon: ShieldCheck, t: "$1M+ GL ACORD 25", d: "General liability certificate with additional-insured endorsements." },
  { icon: Wallet, t: "Net-30/45 capacity", d: "Financial runway to carry municipal payment terms." },
];


export default async function Home() {
  const { govBids } = await getSiteFeatures();
  const [verified, digestCount, openJobs] = await Promise.all([
    prisma.contractorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    govBids ? prisma.municipalBidDigest.count({ where: { closeDate: { gte: new Date() } } }) : Promise.resolve(0),
    prisma.jobPosting.count({ where: { status: "OPEN", ...(govBids ? {} : { buyer: { role: { not: "BUYER_MUNICIPAL" } } }) } }),
  ]);
  const fees = await getFeeSettings();
  const { blight } = await getSiteFeatures();

  const paths = [
    { key: "buyer" as const, icon: HomeIcon, title: "I need work done", sub: "Owners, landlords, property managers and businesses", cta: { href: "/buyer/jobs/new", label: "Post a job — free" }, alt: { href: "/contractors", label: "Browse verified pros" } },
    { key: "contractor" as const, icon: HardHat, title: "I'm a contractor", sub: "Licensed, insured Detroit trades", cta: { href: "/join", label: "Sign up in 10 minutes" }, alt: { href: "/bids", label: "See open jobs" } },
  ];
  return (
    <div>
      {/* HERO: two clear paths, each a 4-step process */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/60 to-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
          <span className="badge-gold"><ShieldCheck className="h-3.5 w-3.5" /> Every contractor is licensed, insured and checked</span>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-navy sm:text-4xl">Hire Detroit contractors you can trust — and pay only when the job is done right.</h1>
          <p className="mt-2 max-w-3xl text-slate-600">Pick your path. Each one is four simple steps.</p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {paths.map((p) => (
              <div key={p.key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2"><p.icon className="h-7 w-7 rounded-lg bg-navy p-1.5 text-white" /><div><h2 className="text-lg font-bold text-navy">{p.title}</h2><p className="text-xs text-slate-500">{p.sub}</p></div></div>
                <ol className="mt-3 space-y-1.5">
                  {FLOWS[p.key].steps.map((s, i) => (
                    <li key={s.t} className="flex items-center gap-2 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span><b className="text-slate-900">{s.t}</b><span className="text-slate-500">— {s.d}</span></li>
                  ))}
                </ol>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link href={p.cta.href} className="btn-primary">{p.cta.label} <ArrowRight className="h-4 w-4" /></Link>
                  <Link href={p.alt.href} className="text-sm font-semibold text-brand hover:underline">{p.alt.label} →</Link>
                </div>
              </div>
            ))}
          </div>
          {blight && <Link href="/fix-blight-ticket" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">Detroit homeowner with a blight ticket? Get it fixed →</Link>}

          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
            <span><b className="text-navy">{verified}</b> verified contractors</span>
            <span><b className="text-navy">{openJobs}</b> open jobs</span>
            <span>Payment held <b className="text-navy">{fees.inspectionDays} days</b> for inspection</span>
            {govBids && <span><b className="text-navy">{digestCount}</b> open City/DHC bids</span>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4"><Explainer title="What is this site?">Big Pivot is a trusted &ldquo;hiring hall&rdquo; for Detroit trades. Owners post work, only checked contractors can quote, and the money is held safely until the job is inspected. See <a href="/how-it-works" className="font-semibold text-brand underline">How It Works</a> for the full picture.</Explainer></div>

      {/* TRUST + MONEY in one compact band */}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-8 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-card p-5">
          <h2 className="font-bold text-navy">Every pro passes 6 checks</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {GATE.map((g) => <li key={g.t} className="flex items-start gap-2 text-sm"><g.icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span><b className="text-slate-900">{g.t}</b></span></li>)}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-card p-5">
          <h2 className="font-bold text-navy">Simple, fair pricing</h2>
          <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
            <li><b className="text-navy">Owners:</b> posting is free. Payment is held until you approve the work.</li>
            <li><b className="text-navy">Contractors:</b> {fees.standardFeePct}% fee on jobs under ${fees.threshold.toLocaleString()}, {fees.largeFeePct}% above — only when you get paid.</li>
            <li><b className="text-navy">Membership:</b> ${PRICING.subscriptionMonthly}/mo, first 60 days free (code <span className="font-mono font-bold text-gold">{PRICING.promoCode}</span>).</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold">
            <Link href="/how-it-works" className="text-brand hover:underline">How it works →</Link>
            <Link href="/showcase" className="text-brand hover:underline">Finished jobs →</Link>
            <Link href="/workshop" className="text-brand hover:underline">Workshop →</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
