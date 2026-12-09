import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { tierFor } from "@/lib/trust";
import { TierBadge } from "@/components/TierBadge";
import { ShareButtons } from "../ShareButtons";

async function find(jobId: string) {
  return prisma.spotlight.findFirst({
    where: { OR: [{ jobId }, { id: jobId }], published: true },
    include: { contractor: { include: { references: { where: { verified: true }, select: { id: true } } } } },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ jobId: string }> }): Promise<Metadata> {
  const sp = await find((await params).jobId);
  if (!sp) return { title: "Spotlight · Big Pivot" };
  const title = `${sp.title} — Completed in Detroit`;
  return { title, description: sp.review, openGraph: { title, description: sp.review, images: [{ url: `/api/spotlight/${sp.id}/image`, width: 1080, height: 1080 }] } };
}

export default async function SpotlightPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const sp = await find(jobId);
  if (!sp) notFound();
  const t = tierFor({ ...sp.contractor, verifiedReferences: sp.contractor.references.length });
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <span className="badge-gold">Completed in Detroit</span>
      <h1 className="section-title mt-2">{sp.title}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <Link href={`/contractors/${sp.contractorId}`} className="font-semibold text-slate-900 hover:underline">{sp.contractor.dbaName ?? sp.contractor.legalName}</Link>
        <TierBadge tier={t.tier} fast={t.fastResponder} />
        <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {sp.neighborhood} · {sp.zipCode}</span>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure><img src={sp.beforeImage} alt="Before" className="h-72 w-full rounded-xl object-cover" /><figcaption className="mt-1 text-xs font-bold text-slate-500">BEFORE</figcaption></figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <figure><img src={sp.afterImage} alt="After" className="h-72 w-full rounded-xl object-cover" /><figcaption className="mt-1 text-xs font-bold text-gold">AFTER</figcaption></figure>
      </div>
      <blockquote className="mt-6 rounded-2xl bg-card p-5">
        <div className="flex">{Array.from({ length: sp.rating }).map((_, i) => <Star key={i} className="h-5 w-5 fill-gold-bright text-gold-bright" />)}</div>
        <p className="mt-2 text-lg italic text-slate-800">&ldquo;{sp.review}&rdquo;</p>
        <footer className="mt-1 text-sm text-slate-500">— {sp.reviewer}</footer>
      </blockquote>
      <div className="mt-6"><ShareButtons id={sp.id} slug={sp.jobId ?? sp.id} title={sp.title} /></div>
      <Link href="/showcase" className="btn-secondary mt-6">More Detroit projects</Link>
    </div>
  );
}
