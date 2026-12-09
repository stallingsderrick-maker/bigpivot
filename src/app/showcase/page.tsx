import Link from "next/link";
import { Explainer } from "@/components/easy/EasyMode";
import { MapPin, Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { tierFor } from "@/lib/trust";
import { TierBadge } from "@/components/TierBadge";
import { ShareButtons } from "./ShareButtons";

export const metadata = { title: "Completed in Detroit · Big Pivot Showcase" };

export default async function Showcase() {
  const spots = await prisma.spotlight.findMany({
    where: { published: true, rating: { gte: 4 }, contractor: { verificationStatus: "VERIFIED" } },
    include: { contractor: { include: { references: { where: { verified: true }, select: { id: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <span className="badge-gold">Completed in Detroit</span>
      <h1 className="section-title mt-2">Detroit Project Spotlights</h1>
      <p className="max-w-2xl text-slate-600">Real jobs, finished by verified contractors and paid through escrow. Every spotlight is one click to share on LinkedIn, Facebook or Instagram.</p>
      <Explainer title="Real jobs, finished and paid">Each card is a completed job with before/after photos and the buyer&apos;s review. Contractors can share them on LinkedIn, Facebook or Instagram with one click — free marketing for them and for Detroit.</Explainer>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {spots.map((sp) => {
          const t = tierFor({ ...sp.contractor, verifiedReferences: sp.contractor.references.length });
          return (
            <article key={sp.id} id={sp.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="grid grid-cols-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="relative"><img src={sp.beforeImage} alt="Before" className="h-48 w-full object-cover" /><span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs font-bold text-white">BEFORE</span></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="relative"><img src={sp.afterImage} alt="After" className="h-48 w-full object-cover" /><span className="absolute left-2 top-2 rounded bg-gold-bright px-2 py-0.5 text-xs font-bold text-slate-900">AFTER</span></div>
              </div>
              <div className="p-5">
                <h2 className="text-lg font-bold text-navy"><Link href={`/showcase/${sp.jobId ?? sp.id}`} className="hover:underline">{sp.title}</Link></h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <Link href={`/contractors/${sp.contractorId}`} className="font-semibold text-slate-900 hover:underline">{sp.contractor.dbaName ?? sp.contractor.legalName}</Link>
                  <TierBadge tier={t.tier} />
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {sp.neighborhood} · {sp.zipCode}</span>
                </div>
                <p className="mt-3 flex gap-1 text-sm italic text-slate-700"><span className="flex shrink-0">{Array.from({ length: sp.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-gold-bright text-gold-bright" />)}</span> &ldquo;{sp.review}&rdquo; <span className="not-italic text-slate-500">— {sp.reviewer}</span></p>
                <div className="mt-4"><ShareButtons id={sp.id} slug={sp.jobId ?? sp.id} title={sp.title} /></div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
