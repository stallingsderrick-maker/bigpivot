import Link from "next/link";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { Explainer } from "@/components/easy/EasyMode";
import {
  ArrowRight, BadgeCheck, Building2, FileCheck2, Landmark, Lock, School, ShieldCheck, Users, Wallet, CalendarDays, Snowflake, Sun, Leaf, Flower2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SEASONAL, currentSeasonIndex } from "@/lib/constants";
import { PRICING, usd } from "@/lib/fees";
import { getFeeSettings } from "@/lib/settings";

const GATE = [
  { icon: Building2, t: "LLC or Corp only", d: "No sole proprietors. Real entities with real accountability." },
  { icon: FileCheck2, t: "EIN + W-9 (Rev. 3-2024)", d: "Current-revision W-9 on file. EINs are stored masked — never public." },
  { icon: Landmark, t: "Business bank match", d: "Business account name must match the legal or DBA name." },
  { icon: BadgeCheck, t: "Michigan LARA license", d: "Trade license verified against the state LARA registry." },
  { icon: ShieldCheck, t: "$1M+ GL ACORD 25", d: "General liability certificate with additional-insured endorsements." },
  { icon: Wallet, t: "Net-30/45 capacity", d: "Financial runway to carry municipal payment terms." },
];

const SEASON_ICONS = [Snowflake, Flower2, Sun, Leaf];

export default async function Home() {
  const { govBids } = await getSiteFeatures();
  const [verified, digestCount, openJobs] = await Promise.all([
    prisma.contractorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    govBids ? prisma.municipalBidDigest.count({ where: { closeDate: { gte: new Date() } } }) : Promise.resolve(0),
    prisma.jobPosting.count({ where: { status: "OPEN", ...(govBids ? {} : { buyer: { role: { not: "BUYER_MUNICIPAL" } } }) } }),
  ]);
  const si = currentSeasonIndex();
  const fees = await getFeeSettings();
  const { blight } = await getSiteFeatures();

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-blue-50/60 to-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 lg:grid-cols-[1.2fr_1fr] lg:py-24">
          <div>
            <span className="badge-gold mb-5"><ShieldCheck className="h-3.5 w-3.5" /> Every contractor passes the &ldquo;No Jack Legs&rdquo; gate</span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-navy sm:text-5xl">
              Detroit&apos;s Pre-Vetted Municipal &amp; Commercial Contractor Marketplace
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">
              Bid-ready skilled trades for the City of Detroit, Detroit Housing Commission, school districts, property managers and
              commercial buyers — with compliance verified up front and payments protected in escrow.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/contractors" className="btn-primary px-6 py-3 text-base">Find Verified Contractors <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/join" className="btn-secondary px-6 py-3 text-base">I&apos;m a Contractor — Get Verified</Link>
              <Link href="/overview" className="self-center text-sm font-semibold text-brand underline-offset-4 hover:underline">See it all on one screen →</Link>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              {[
                { n: verified, l: "Verified contractors" },
                govBids ? { n: digestCount, l: "Open city/DHC bids" } : { n: `${fees.inspectionDays} days`, l: "Inspection before payout" },
                { n: openJobs, l: govBids ? "Open buyer scopes" : "Open jobs from owners" },
              ].map((s) => (
                <div key={s.l}>
                  <div className="text-3xl font-extrabold text-navy">{s.n}</div>
                  <div className="text-xs font-medium text-slate-500">{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Buyer search card */}
          <div className="card self-center bg-white p-6 shadow-xl shadow-blue-900/5">
            <h2 className="text-lg font-bold text-navy">Who are you hiring for?</h2>
            <div className="mt-4 grid gap-3">
              {[
                { icon: Landmark, t: "City of Detroit / Municipal", d: "Prevailing-wage & bonded crews", href: "/contractors?davisBacon=1&bonded=1" },
                { icon: Building2, t: "Detroit Housing Commission", d: "HUD Section 3 & Capital Fund ready", href: "/contractors?hud=1" },
                { icon: School, t: "School Districts (UPrep)", d: "Facility, HVAC & grounds", href: "/contractors?trade=HVAC" },
                { icon: Users, t: "Property Managers & Commercial", d: "Unit turns, TI, emergency service", href: "/contractors" },
              ].map((x) => (
                <Link key={x.t} href={x.href} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-card p-3 transition hover:border-brand hover:bg-blue-50">
                  <x.icon className="h-8 w-8 rounded-md bg-navy p-1.5 text-white" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-slate-900">{x.t}</div>
                    <div className="text-xs text-slate-500">{x.d}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-brand" />
                </Link>
              ))}
            </div>
            <Link href="/buyer/jobs/new" className="btn-primary mt-4 w-full">Post a Scope — Free</Link>
            {blight && <Link href="/fix-blight-ticket" className="mt-3 block text-center text-sm font-semibold text-brand hover:underline">Detroit homeowner with a blight ticket? Get it fixed →</Link>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
        <Explainer title="What is this site?">Big Pivot is like a trusted &ldquo;hiring hall&rdquo; for Detroit trades. Buyers (the City, DHC, schools, landlords) post work. Only contractors who passed strict checks can quote. Payment is held safely until the job is inspected. Start with <a href="/how-it-works" className="font-semibold text-brand underline">How It Works</a> or <a href="/overview" className="font-semibold text-brand underline">At a Glance</a>.</Explainer>
      </div>
      {/* WORKSHOP BANNER */}
      <section className="bg-navy">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 py-6 text-white md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <CalendarDays className="h-10 w-10 shrink-0 rounded-lg bg-gold-bright p-2 text-slate-900" />
            <div>
              <div className="text-lg font-bold">The Big Pivot Workshop — Get Government Bid-Ready</div>
              <div className="text-sm text-blue-100">
                Power {usd(PRICING.workshop.POWER)} · Elite {usd(PRICING.workshop.ELITE)} · VIP {usd(PRICING.workshop.VIP)} — every seat includes
                a 60-day free marketplace trial (code <span className="font-mono font-bold text-gold-bright">{PRICING.promoCode}</span>)
              </div>
            </div>
          </div>
          <Link href="/workshop" className="btn-gold whitespace-nowrap">Reserve Your Seat</Link>
        </div>
      </section>

      {/* NO JACK LEGS */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <div className="max-w-2xl">
          <span className="badge-blue mb-3"><Lock className="h-3.5 w-3.5" /> Hard quality gate</span>
          <h2 className="section-title">No Jack Legs. No exceptions.</h2>
          <p className="mt-3 text-slate-600">
            Contractors are invisible in search and cannot bid on municipal scopes until they clear every check below. Buyers skip the
            paperwork chase; qualified trades skip the race to the bottom.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GATE.map((g, i) => (
            <div key={g.t} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-gold"><g.icon className="h-5 w-5" /></span>
                <span className="text-xs font-bold text-slate-400">STEP {i + 1}</span>
              </div>
              <h3 className="mt-3 font-bold text-navy">{g.t}</h3>
              <p className="mt-1 text-sm text-slate-600">{g.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-brand/20 bg-blue-50 p-5">
            <h3 className="font-bold text-navy">Prime GC track: Sub-Tier COI Vault</h3>
            <p className="mt-1 text-sm text-slate-600">GCs who use subcontractors upload and track every sub&apos;s insurance certificate, with expiration alerts before a lapse puts a municipal contract at risk.</p>
          </div>
          <div className="rounded-xl border border-gold/30 bg-amber-50 p-5">
            <h3 className="font-bold text-navy">Verified references that grow the network</h3>
            <p className="mt-1 text-sm text-slate-600">Every contractor submits 3–5 commercial references. Each reference confirms past performance and is invited to post their own scopes for free.</p>
          </div>
        </div>
      </section>

      {/* SEASONAL PIPELINE */}
      <section className="border-y border-slate-200 bg-card">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <h2 className="section-title">Seasonal Trade Pipeline</h2>
          <p className="mt-2 text-slate-600">What Detroit public and commercial buyers are procuring right now — and what&apos;s coming next.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {SEASONAL.map((s, i) => {
              const Icon = SEASON_ICONS[i];
              const active = i === si;
              return (
                <div key={s.season} className={`rounded-xl border p-5 ${active ? "border-brand bg-white shadow-lg ring-2 ring-brand/20" : "border-slate-200 bg-white"}`}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold text-navy"><Icon className="h-5 w-5 text-brand" /> {s.season}</span>
                    {active ? <span className="badge-gold">Now</span> : <span className="text-xs text-slate-400">{s.months}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.trades.map((t) => (
                      <Link key={t} href={`/contractors?trade=${encodeURIComponent(t)}`} className="badge-blue hover:bg-blue-100">{t}</Link>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{s.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW MONEY MOVES */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <h2 className="section-title">Protected payments, transparent pricing</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="card p-6">
            <h3 className="font-bold text-navy">Escrow with a 7-day inspection hold</h3>
            <p className="mt-2 text-sm text-slate-600">Buyers fund escrow up front. Funds release automatically after a {fees.inspectionDays}-day post-completion inspection window.</p>
            <p className="mt-3 text-sm"><b className="text-navy">{fees.standardFeePct}%</b> platform fee under {usd(fees.threshold)} · <b className="text-navy">{fees.largeFeePct}%</b> on contracts {usd(fees.threshold)}+ · Municipal Elite pros pay {fees.eliteFeePct}%</p>
          </div>
          <div className="card p-6">
            <h3 className="font-bold text-navy">Contractor membership</h3>
            <p className="mt-2 text-sm text-slate-600">{usd(PRICING.subscriptionMonthly)}/mo for verified listing, bid board access and the COI vault.</p>
            <p className="mt-3 text-sm">Promo <span className="font-mono font-bold text-gold">{PRICING.promoCode}</span> = 60 days free</p>
          </div>
          <div className="card p-6">
            <h3 className="font-bold text-navy">Bid-ready services</h3>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              <li>Capability Statement PDF — <b>{usd(PRICING.capabilityStatement)}</b></li>
              <li>Concierge Bid-Ready (organized) — <b>{usd(PRICING.conciergeOrganized)}</b></li>
              <li>Concierge Bid-Ready (disorganized) — <b>{usd(PRICING.conciergeDisorganized)}</b></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/bids" className="btn-primary">View Live Bid Board <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/checkout/demo" className="btn-secondary">See Escrow Checkout</Link>
          <Link href="/showcase" className="btn-secondary">Completed in Detroit</Link>
          <Link href="/trust-ledger" className="btn-gold">Municipal Trust Ledger</Link>
        </div>
      </section>
    </div>
  );
}
