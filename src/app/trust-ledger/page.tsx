import { BadgeCheck, Building2, HardHat, Landmark, ShieldCheck, Users } from "lucide-react";
import { Explainer } from "@/components/easy/EasyMode";
import { prisma } from "@/lib/prisma";
import { parseJson } from "@/lib/public";
import { usd } from "@/lib/fees";
import { TRADES } from "@/lib/constants";

export const metadata = { title: "Municipal Trust Ledger · Big Pivot" };

export default async function TrustLedger() {
  const [verified, released, refs] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, select: { glCoverageAmount: true, badgesJson: true, hasPerformanceBond: true, davisBaconReady: true, hudCapitalFundReady: true, primaryTrade: true, completedJobs: true } }),
    prisma.escrowTransaction.findMany({ where: { status: "RELEASED" }, select: { totalAmount: true } }),
    prisma.contractorReference.count({ where: { verified: true } }),
  ]);
  const n = verified.length || 1;
  const has = (b: string) => verified.filter((v) => parseJson<string[]>(v.badgesJson, []).includes(b)).length;
  const pct = (x: number) => `${Math.round((x / n) * 100)}%`;
  const gl = verified.reduce((s, v) => s + v.glCoverageAmount, 0);
  const stats = [
    { i: ShieldCheck, l: "Verified contractors", v: String(verified.length), s: "100% passed the No Jack Legs gate" },
    { i: Landmark, l: "Combined GL coverage", v: `$${(gl / 1_000_000).toFixed(0)}M`, s: "per-occurrence limits, verified ACORD 25" },
    { i: HardHat, l: "Paid through escrow", v: usd(released.reduce((s, e) => s + e.totalAmount, 0)), s: `${released.length} completed jobs` },
    { i: Users, l: "Verified references", v: String(refs), s: "past clients confirmed performance" },
  ];
  const participation = [
    { l: "MBE (minority-owned)", v: has("MBE") },
    { l: "WBE (women-owned)", v: has("WBE") },
    { l: "HUD Section 3", v: has("HUD Section 3") },
    { l: "Detroit-Based", v: has("Detroit-Based") },
    { l: "Veteran-Owned", v: has("Veteran-Owned") },
    { l: "Performance bonded", v: verified.filter((v) => v.hasPerformanceBond).length },
    { l: "Davis-Bacon ready", v: verified.filter((v) => v.davisBaconReady).length },
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <span className="badge-gold"><BadgeCheck className="h-3.5 w-3.5" /> Live · read-only · shareable</span>
      <h1 className="section-title mt-2">Municipal Trust Ledger</h1>
      <p className="max-w-2xl text-slate-600">A civic scorecard for the City of Detroit, the Detroit Housing Commission, school districts and foundation partners: who&apos;s verified, how well they&apos;re insured, and how much of the bench is local, minority-, women- and Section 3-owned.</p>
      <Explainer title="What this scorecard shows">A live report card for public partners: how many contractors are verified, how much insurance stands behind them, and how much of the bench is Detroit-based, minority-, women- or Section 3-owned. Numbers update automatically.</Explainer>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.l} className="card p-5">
            <x.i className="h-6 w-6 text-gold" />
            <div className="mt-2 text-3xl font-extrabold text-navy">{x.v}</div>
            <div className="text-sm font-semibold text-slate-900">{x.l}</div>
            <div className="text-xs text-slate-500">{x.s}</div>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-bold text-navy">Participation & readiness</h2>
          <div className="mt-4 space-y-3">
            {participation.map((p) => (
              <div key={p.l}>
                <div className="flex justify-between text-sm"><span className="text-slate-700">{p.l}</span><span className="font-bold text-navy">{p.v} · {pct(p.v)}</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand" style={{ width: pct(p.v) }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 font-bold text-navy"><Building2 className="h-5 w-5" /> Verified bench by trade</h2>
          <table className="mt-4 w-full text-sm">
            <tbody className="divide-y divide-slate-200">
              {TRADES.map((t) => {
                const c = verified.filter((v) => v.primaryTrade === t).length;
                return <tr key={t}><td className="py-2 text-slate-700">{t}</td><td className="py-2 text-right font-bold text-navy">{c}</td><td className="w-1/2 py-2 pl-3"><div className="h-2 rounded-full bg-gold-bright" style={{ width: `${(c / n) * 100 * 2.5}%`, maxWidth: "100%" }} /></td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-6 text-xs text-slate-500">Figures update live from the marketplace. This demo uses sample data.</p>
    </div>
  );
}
