import { AccessDenied } from "@/components/AccessDenied";
import { runAutomations } from "@/lib/automations";
import { usingDefaultCredentials } from "@/lib/session";
import { getSettings, SETTING_DEFS } from "@/lib/settings";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { gateChecks } from "@/lib/gate";
import { parseJson } from "@/lib/public";
import { AdminConsole } from "./AdminConsole";

export default async function AdminPage() {
  const role = await getRole();
  if (role !== "SUPER_ADMIN") return <AccessDenied who="Super Admin (Derrick)" href="/login?as=SUPER_ADMIN" />;
  const automation = await runAutomations();
  const [auditLog, dispatch, settings] = await Promise.all([
    prisma.auditEvent.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 60 }),
    getSettings(),
  ]);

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
      auditLog={auditLog.map((a) => ({ id: a.id, actor: a.actor, action: a.action, entity: a.entity, detail: a.detailJson, at: a.createdAt.toISOString() }))}
      dispatch={dispatch.map((n) => ({ id: n.id, audience: n.audience, channel: n.channel, title: n.title, status: n.deliveryStatus, at: n.createdAt.toISOString() }))}
      settings={Object.entries(SETTING_DEFS).map(([key, d]) => ({ key, label: d.label, value: settings[key], min: d.min, max: d.max }))}
      automation={automation}
      defaultCreds={usingDefaultCredentials()}
    />
  );
}
