import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { gateChecks } from "@/lib/gate";
import { parseJson } from "@/lib/public";
import { AdminConsole } from "./AdminConsole";

export default async function AdminPage() {
  const role = await getRole();
  if (role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <Lock className="mx-auto h-12 w-12 text-gold" />
        <h1 className="mt-3 text-2xl font-bold text-navy">Admin only</h1>
        <p className="mt-2 text-slate-600">Switch to <b>Admin</b> in the demo bar above to open the Command Center.</p>
        <Link href="/" className="btn-secondary mt-6">Back home</Link>
      </div>
    );
  }

  const [pending, verifiedCount, rejectedCount, digest, escrows, workshops, bids, refs, cois] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" }, orderBy: { createdAt: "desc" }, include: { _count: { select: { references: true, subCOIs: true } } } }),
    prisma.contractorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    prisma.contractorProfile.count({ where: { verificationStatus: "REJECTED" } }),
    prisma.municipalBidDigest.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.escrowTransaction.findMany({ orderBy: { createdAt: "desc" }, include: { job: { select: { title: true } } } }),
    prisma.workshopRegistration.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.bidSubmission.count(),
    prisma.contractorReference.findMany({ select: { verified: true, claimedBuyer: true } }),
    prisma.subcontractorCOI.findMany({ where: { status: { in: ["EXPIRING", "EXPIRED"] } }, include: { contractor: { select: { legalName: true } } } }),
  ]);

  return (
    <AdminConsole
      stats={{
        verified: verifiedCount, pending: pending.length, rejected: rejectedCount, bids,
        refsTotal: refs.length, refsVerified: refs.filter((r) => r.verified).length, refsClaimed: refs.filter((r) => r.claimedBuyer).length,
      }}
      pending={pending.map((p) => ({
        id: p.id, legalName: p.legalName, entityType: p.entityType, primaryTrade: p.primaryTrade, zipCode: p.zipCode, einMasked: p.einMasked,
        laraLicenseNumber: p.laraLicenseNumber, laraVerified: p.laraVerified, glCoverageAmount: p.glCoverageAmount, createdAt: p.createdAt.toISOString(),
        badges: parseJson<string[]>(p.badgesJson, []), refCount: p._count.references, subCount: p._count.subCOIs,
        checks: gateChecks(p),
      }))}
      digest={digest.map((d) => ({ id: d.id, negotiationId: d.negotiationId, title: d.title, solicitationType: d.solicitationType, closeDate: d.closeDate.toISOString() }))}
      escrows={escrows.map((e) => ({
        id: e.id, title: e.job.title, totalAmount: e.totalAmount, platformFeePercent: e.platformFeePercent, platformFeeAmount: e.platformFeeAmount,
        netPayoutAmount: e.netPayoutAmount, status: e.status, inspectionWindowEndsAt: e.inspectionWindowEndsAt?.toISOString() ?? null,
      }))}
      workshops={workshops.map((w) => ({ id: w.id, name: w.name, companyName: w.companyName, tier: w.tier, pricePaid: w.pricePaid, trialCodeIssued: w.trialCodeIssued }))}
      coiAlerts={cois.map((c) => ({ id: c.id, gc: c.contractor.legalName, sub: c.subCompanyName, status: c.status, expiresAt: c.expiresAt.toISOString() }))}
    />
  );
}
