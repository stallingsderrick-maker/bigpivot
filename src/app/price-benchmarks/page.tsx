import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, Landmark } from "lucide-react";
import { getRole, isAdmin } from "@/lib/role";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { activeContracts, benchmarkDates, categoryStats, DPS_PRICES, DPS_SOURCE } from "@/lib/dpscd";
import { Explainer } from "@/components/easy/EasyMode";
import { PriceExplorer } from "./PriceExplorer";
import { usd } from "@/lib/fees";

export const metadata = { title: "District Price Benchmarks · Big Pivot" };

export default async function PriceBenchmarks() {
  const [role, f] = await Promise.all([getRole(), getSiteFeatures()]);
  if (!f.priceTool && role !== "SUPER_ADMIN") notFound();
  const full = role === "CONTRACTOR" || isAdmin(role);
  const { today, cutoff } = benchmarkDates(); // current, or ended in the last 18 months
  const active = activeContracts(cutoff);
  const stats = categoryStats(active);
  const activeIds = new Set(active.map((c) => c.id.split(" ")[0]));
  // Clearest rows first: real descriptions with a unit, then rate tables, then terse rows ("1 · Each").
  const clarity = (p: (typeof DPS_PRICES)[number]) => p.item.replace(/\b(each|per|hour|lin|ft|sq)\b/gi, "").replace(/[^a-z]/gi, "").length + (p.unit !== "see columns" ? 20 : 0);
  const prices = DPS_PRICES.filter((p) => activeIds.has(p.contract)).sort((a, b) => clarity(b) - clarity(a));
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {!f.priceTool && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900"><b>Preview</b> — hidden from everyone else. Turn it on in Admin → Settings.</p>}
      <span className="badge-gold"><Landmark className="h-3.5 w-3.5" /> From public school district contracts</span>
      <h1 className="section-title mt-2">What Detroit Public Schools pays contractors</h1>
      <p className="mt-1 max-w-3xl text-slate-600">Real unit prices and contract amounts from the district&apos;s published contracts, so you can price your bid to win.</p>
      <Explainer title="How to use this">Search for the kind of work you do (for example &ldquo;snow&rdquo;, &ldquo;per hour&rdquo; or &ldquo;roof&rdquo;). Each row shows what the district pays today, who it pays, and links to the original contract. Prices come from the contract documents; older scanned contracts can&apos;t be read, so they show the total amount only.</Explainer>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {stats.slice(0, 10).map((s) => (
          <div key={s.category} className="rounded-xl border border-slate-200 bg-card p-3">
            <div className="text-xs font-semibold text-slate-500">{s.category}</div>
            <div className="text-lg font-extrabold text-navy">{usd(s.total)}</div>
            <div className="text-[11px] text-slate-500">{s.count} contract{s.count === 1 ? "" : "s"}</div>
          </div>
        ))}
      </div>

      {full ? (
        <PriceExplorer prices={prices} contracts={active} today={today} />
      ) : (
        <div className="mt-6 rounded-2xl border-2 border-gold-bright bg-amber-50 p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-gold" />
          <h2 className="mt-2 text-lg font-bold text-navy">{prices.length} price lines from {active.length} current and recent contracts</h2>
          <p className="mx-auto mt-1 max-w-xl text-sm text-slate-700">Verified Big Pivot contractors see every price line — hourly rates, per-visit and per-unit prices — with the vendor and the original contract.</p>
          <Link href="/join" className="btn-primary mt-4">Get verified to see the prices</Link>
        </div>
      )}
      <p className="mt-6 text-xs text-slate-500">Source: Detroit Public Schools Community District public contract data (<a href={DPS_SOURCE} className="underline" target="_blank" rel="noreferrer">api2.detroitk12.org</a>). Big Pivot is not affiliated with DPSCD. Amounts are contract maximums; check each contract for exact terms.</p>
    </div>
  );
}
