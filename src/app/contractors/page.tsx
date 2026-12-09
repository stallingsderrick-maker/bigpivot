import Link from "next/link";
import { Explainer } from "@/components/easy/EasyMode";
import { MapPin, ShieldCheck, SlidersHorizontal, Users } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { publicContractorSelect, parseJson } from "@/lib/public";
import { TRADES } from "@/lib/constants";
import { BadgeList, Stars, VerifiedPill } from "@/components/Badges";
import { TierBadge } from "@/components/TierBadge";
import { tierFor } from "@/lib/trust";

type SP = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = [
  { key: "mbe", label: "MBE" },
  { key: "wbe", label: "WBE" },
  { key: "hud", label: "HUD Section 3" },
  { key: "detroit", label: "Detroit-Based" },
  { key: "bonded", label: "Performance Bonded" },
  { key: "davisBacon", label: "Davis-Bacon Prevailing Wage Ready" },
];

export default async function ContractorsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const trade = get("trade");
  const q = get("q");

  // No Jack Legs: only VERIFIED contractors are ever publicly listed
  const where: Prisma.ContractorProfileWhereInput = { verificationStatus: "VERIFIED", AND: [] };
  const and = where.AND as Prisma.ContractorProfileWhereInput[];
  if (trade) and.push({ primaryTrade: trade });
  if (q) and.push({ OR: [{ legalName: { contains: q } }, { dbaName: { contains: q } }, { bio: { contains: q } }, { zipCode: { contains: q } }] });
  if (get("mbe")) and.push({ badgesJson: { contains: '"MBE"' } });
  if (get("wbe")) and.push({ badgesJson: { contains: '"WBE"' } });
  if (get("hud")) and.push({ OR: [{ badgesJson: { contains: "HUD Section 3" } }, { hudCapitalFundReady: true }] });
  if (get("detroit")) and.push({ badgesJson: { contains: "Detroit-Based" } });
  if (get("bonded")) and.push({ hasPerformanceBond: true });
  if (get("davisBacon")) and.push({ davisBaconReady: true });

  const rows = await prisma.contractorProfile.findMany({
    where,
    select: { ...publicContractorSelect, _count: { select: { references: { where: { verified: true } } } } },
  });
  // Municipal Elite first, then by Trust Score (priority placement perk)
  const rank = { MUNICIPAL_ELITE: 0, GOLD_STANDARD: 1, VERIFIED_PRO: 2 } as const;
  const list = rows
    .map((c) => ({ ...c, t: tierFor({ ...c, verifiedReferences: c._count.references }) }))
    .sort((a, b) => rank[a.t.tier] - rank[b.t.tier] || b.t.score - a.t.score);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="section-title">Verified Contractor Directory</h1>
          <p className="mt-1 text-slate-600">Every listing below has cleared the No Jack Legs gate: entity, EIN, W-9, bank match, LARA, $1M+ GL, and Net-30/45.</p>
        </div>
        <span className="badge-gold self-start md:self-auto"><ShieldCheck className="h-3.5 w-3.5" /> {list.length} verified matches</span>
      </div>

      <Explainer title="How to use this directory">Everyone listed here already passed our &ldquo;No Jack Legs&rdquo; checks (real business, licensed, insured). Use the filters on the left — for example tick <b>HUD Section 3</b> for DHC work. <b>Municipal Elite</b> contractors are the top-rated and are shown first. Phone numbers stay hidden until you hire through escrow.</Explainer>
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <form method="get" className="card h-fit space-y-5 p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 font-bold text-navy"><SlidersHorizontal className="h-4 w-4" /> Filters</div>
          <div>
            <label className="label" htmlFor="q">Search</label>
            <input id="q" name="q" defaultValue={q} placeholder="Name, keyword, or ZIP" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="trade">Trade</label>
            <select id="trade" name="trade" defaultValue={trade ?? ""} className="input">
              <option value="">All trades</option>
              {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <span className="label">Certifications & readiness</span>
            {FILTERS.map((f) => (
              <label key={f.key} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name={f.key} value="1" defaultChecked={!!get(f.key)} className="h-4 w-4 accent-brand" />
                {f.label}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary flex-1">Apply</button>
            <Link href="/contractors" className="btn-secondary">Reset</Link>
          </div>
        </form>

        <div className="space-y-4">
          {list.length === 0 && (
            <div className="card p-10 text-center text-slate-500">No verified contractors match those filters yet. Try removing one.</div>
          )}
          {list.map((c) => {
            const badges = parseJson<string[]>(c.badgesJson, []);
            return (
              <Link key={c.id} href={`/contractors/${c.id}`} className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-brand hover:shadow-lg">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-navy text-xl font-extrabold text-white">
                    {c.legalName.split(" ").slice(0, 2).map((w) => w[0]).join("")}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">{c.dbaName ?? c.legalName}</h2>
                      <VerifiedPill />
                      <TierBadge tier={c.t.tier} fast={c.t.fastResponder} />
                    </div>
                    {c.dbaName && <p className="text-xs text-slate-500">{c.legalName}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                      <span className="badge-blue">{c.primaryTrade}</span>
                      <Stars rating={c.googleRating} count={c.googleReviewCount} />
                      <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {c.zipCode} · {c.serviceRadiusMiles} mi</span>
                      {c.usesSubcontractors && <span className="flex items-center gap-1"><Users className="h-4 w-4" /> Prime GC</span>}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">{c.bio}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <BadgeList badges={badges} />
                      {c.hasPerformanceBond && <span className="badge-blue">Bonded</span>}
                      {c.davisBaconReady && <span className="badge-blue">Davis-Bacon Ready</span>}
                      <span className="badge-blue">GL ${(c.glCoverageAmount / 1_000_000).toFixed(0)}M</span>
                    </div>
                  </div>
                  <div className="flex items-start sm:flex-col sm:items-end">
                    <span className="flex flex-col items-end gap-1"><span className="text-xs font-bold text-slate-500">Trust {c.t.score}</span><span className="btn-primary">View Profile</span></span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
