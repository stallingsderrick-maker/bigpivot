import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { EscrowFlow } from "./EscrowFlow";

export default async function EscrowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const role = await getRole();
  const e = await prisma.escrowTransaction.findUnique({
    where: { id },
    include: { job: { include: { buyer: true } }, proofs: { orderBy: { createdAt: "desc" } }, disputes: { orderBy: { createdAt: "desc" } } },
  });
  if (!e) notFound();
  const contractor = e.contractorId ? await prisma.contractorProfile.findUnique({ where: { id: e.contractorId } }) : null;
  const splits = JSON.parse(e.splitsJson) as { contractorId: string; percent: number; amount: number }[];
  const subNames = splits.length ? Object.fromEntries((await prisma.contractorProfile.findMany({ where: { id: { in: splits.map((s) => s.contractorId) } }, select: { id: true, legalName: true } })).map((c) => [c.id, c.legalName])) : {};
  // Deposit is funded on this page, so both sides may now see each other's contact details.
  return (
    <EscrowFlow
      role={role}
      escrow={{
        id: e.id, status: e.status, total: e.totalAmount, deposit: e.depositAmount, feePct: e.platformFeePercent, fee: e.platformFeeAmount, net: e.netPayoutAmount,
        inspectionEndsAt: e.inspectionWindowEndsAt?.toISOString() ?? null, releasedAt: e.releasedAt?.toISOString() ?? null, releaseReason: e.releaseReason, createdAt: e.createdAt.toISOString(),
      }}
      job={{ title: e.job.title, zip: e.job.zipCode, buyer: e.job.buyer.orgName ?? e.job.buyer.name, buyerEmail: e.job.buyer.email }}
      contractor={contractor ? { name: contractor.dbaName ?? contractor.legalName, owner: `${contractor.ownerFirstName} ${contractor.ownerLastName}`.trim(), phone: contractor.phone, email: contractor.email } : null}
      proof={e.proofs[0] ? { before: e.proofs[0].beforeImage, after: e.proofs[0].afterImage, note: e.proofs[0].note, at: e.proofs[0].createdAt.toISOString() } : null}
      dispute={e.disputes[0] ? { id: e.disputes[0].id, reason: e.disputes[0].reason, buyerEvidence: e.disputes[0].buyerEvidence, contractorEvidence: e.disputes[0].contractorEvidence, status: e.disputes[0].status, resolution: e.disputes[0].resolution, summary: e.disputes[0].summary } : null}
      splits={splits.map((s) => ({ ...s, name: subNames[s.contractorId] ?? "Sub" }))}
    />
  );
}
