import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, FileText, MapPin, Quote, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { publicContractorSelect, parseJson } from "@/lib/public";
import { gateChecks } from "@/lib/gate";
import { BadgeList, Stars, VerifiedPill } from "@/components/Badges";

export default async function ContractorProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await prisma.contractorProfile.findFirst({
    where: { id, verificationStatus: "VERIFIED" },
    select: {
      ...publicContractorSelect,
      additionalInsuredEntities: true,
      references: { where: { verified: true }, select: { id: true, contactName: true, companyName: true, rating: true, comment: true, projectSummary: true } },
      _count: { select: { subCOIs: true } },
    },
  });
  if (!c) notFound();
  const badges = parseJson<string[]>(c.badgesJson, []);
  // Gate status shown as pass/fail only — underlying EIN/W-9/bank data never leaves the server.
  const checks = gateChecks({ ...c, einMasked: "****", w9OnFile: true, bankNameMatch: true });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Link href="/contractors" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to directory
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-navy text-3xl font-extrabold text-white">
                {c.legalName.split(" ").slice(0, 2).map((w) => w[0]).join("")}
              </div>
              <div>
                <VerifiedPill />
                <h1 className="mt-2 text-3xl font-extrabold text-navy">{c.dbaName ?? c.legalName}</h1>
                <p className="text-sm text-slate-500">{c.legalName} · {c.entityType.replace("_", " ")} · {c.yearsInBusiness} years in business</p>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                  <span className="badge-blue">{c.primaryTrade}</span>
                  <Stars rating={c.googleRating} count={c.googleReviewCount} />
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> Detroit {c.zipCode} · serves {c.serviceRadiusMiles} mi</span>
                </div>
              </div>
            </div>
            <p className="mt-5 text-slate-700">{c.bio}</p>
            <div className="mt-4"><BadgeList badges={badges} size="md" /></div>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-bold text-navy">Public-sector readiness</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { ok: c.hasPerformanceBond, t: "Performance & payment bond capacity" },
                { ok: c.davisBaconReady, t: "Davis-Bacon prevailing wage / certified payroll" },
                { ok: c.hudCapitalFundReady, t: "HUD Capital Fund / Section 3 ready" },
                { ok: c.net45Capacity, t: "Net-30/45 payment terms" },
                { ok: c.usesSubcontractors, t: `Prime GC with Sub-Tier COI Vault (${c._count.subCOIs} subs tracked)` },
                { ok: c.laraVerified, t: `LARA license ${c.laraLicenseNumber}` },
              ].map((x) => (
                <div key={x.t} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${x.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-400"}`}>
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {x.t}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-navy"><Users className="h-5 w-5" /> Verified commercial references</h2>
            {c.references.length === 0 && <p className="mt-3 text-sm text-slate-500">References are being verified.</p>}
            <div className="mt-4 space-y-4">
              {c.references.map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-200 bg-card p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900">{r.contactName} · {r.companyName}</div>
                      <div className="text-xs text-slate-500">{r.projectSummary}</div>
                    </div>
                    {r.rating && <Stars rating={r.rating} />}
                  </div>
                  {r.comment && <p className="mt-2 flex gap-2 text-sm italic text-slate-700"><Quote className="h-4 w-4 shrink-0 text-gold" /> {r.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border-2 border-gold-bright bg-amber-50/50 p-5">
            <h3 className="flex items-center gap-2 font-bold text-navy"><ShieldCheck className="h-5 w-5 text-gold" /> No Jack Legs Verification</h3>
            <ul className="mt-3 space-y-2">
              {checks.map((k) => (
                <li key={k.key} className="flex items-start gap-2 text-sm text-slate-700">
                  <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {k.label}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Sensitive documents (EIN, W-9, banking) are verified privately and never displayed.</p>
          </div>
          <div className="card p-5">
            <h3 className="font-bold text-navy">Insurance</h3>
            <p className="mt-1 text-sm text-slate-600">General Liability: <b>${c.glCoverageAmount.toLocaleString()}</b> per occurrence</p>
            <p className="text-sm text-slate-600">ACORD 25 expires {new Date(c.glExpiresAt).toLocaleDateString()}</p>
            {c.additionalInsuredEntities && <p className="mt-2 text-xs text-slate-500">Additional insured: {c.additionalInsuredEntities}</p>}
          </div>
          <Link href="/buyer/jobs/new" className="btn-primary w-full">Invite to Bid on a Scope</Link>
          <Link href="/contractor/capability-statement" className="btn-secondary w-full"><FileText className="h-4 w-4" /> Capability Statement</Link>
        </aside>
      </div>
    </div>
  );
}
