import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { gateChecks } from "@/lib/gate";
import { parseJson } from "@/lib/public";
import { AccessDenied } from "@/components/AccessDenied";
import { runAutomations } from "@/lib/automations";
import { OpsPortal } from "./OpsPortal";

export const metadata = { title: "Vendor & Workshop Command Portal · Big Pivot" };

export default async function OpsPage() {
  const role = await getRole();
  if (role !== "OPS_DIRECTOR" && role !== "SUPER_ADMIN") return <AccessDenied who="Ops Director (Regina)" href="/login?as=OPS_DIRECTOR" />;
  await runAutomations();
  const [pending, refs, disputes, workshop, inbox] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" }, orderBy: { createdAt: "desc" }, include: { references: true, subCOIs: true } }),
    prisma.contractorReference.findMany({ orderBy: { createdAt: "desc" }, include: { contractor: { select: { legalName: true } } } }),
    prisma.dispute.findMany({ orderBy: { createdAt: "desc" }, include: { escrow: { include: { job: { include: { buyer: { select: { orgName: true } } } }, proofs: true } } } }),
    prisma.workshopRegistration.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.notification.findMany({ where: { audience: "OPS_DIRECTOR", channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 25 }),
  ]);
  const contractorNames = Object.fromEntries((await prisma.contractorProfile.findMany({ select: { id: true, legalName: true } })).map((c) => [c.id, c.legalName]));
  return (
    <OpsPortal
      viewer={role === "SUPER_ADMIN" ? "Derrick (viewing as Super Admin)" : "Regina"}
      packets={pending.map((p) => ({
        id: p.id, legalName: p.legalName, dbaName: p.dbaName, entityType: p.entityType, trade: p.primaryTrade, zip: p.zipCode, einMasked: p.einMasked,
        lara: p.laraLicenseNumber, laraVerified: p.laraVerified, gl: p.glCoverageAmount, glExpires: p.glExpiresAt.toISOString(), w9: p.w9OnFile, bank: p.bankNameMatch,
        additionalInsured: p.additionalInsuredEntities, badges: parseJson<string[]>(p.badgesJson, []), createdAt: p.createdAt.toISOString(),
        refsVerified: p.references.filter((r) => r.verified).length, refsTotal: p.references.length, subs: p.subCOIs.length, checks: gateChecks(p),
      }))}
      references={refs.map((r) => ({ id: r.id, contact: r.contactName, company: r.companyName, contractor: r.contractor.legalName, project: r.projectSummary, verified: r.verified, rating: r.rating, comment: r.comment, claimed: r.claimedBuyer, token: r.verificationToken }))}
      disputes={disputes.map((d) => ({
        id: d.id, job: d.escrow.job.title, buyer: d.escrow.job.buyer.orgName ?? "Buyer", contractor: d.escrow.contractorId ? contractorNames[d.escrow.contractorId] ?? "" : "", amount: d.escrow.totalAmount,
        reason: d.reason, buyerEvidence: d.buyerEvidence, contractorEvidence: d.contractorEvidence, summary: d.summary, status: d.status, resolution: d.resolution,
        escrowId: d.escrowId, photos: d.escrow.proofs[0] ? { before: d.escrow.proofs[0].beforeImage, after: d.escrow.proofs[0].afterImage } : null, createdAt: d.createdAt.toISOString(),
      }))}
      workshop={workshop.map((w) => ({ id: w.id, name: w.name, email: w.email, company: w.companyName, tier: w.tier, code: w.trialCodeIssued, checkedIn: w.checkedIn }))}
      inbox={inbox.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, at: n.createdAt.toISOString(), read: !!n.readAt }))}
    />
  );
}
