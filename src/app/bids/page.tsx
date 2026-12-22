import { prisma } from "@/lib/prisma";
import { ProcessSteps } from "@/components/ProcessSteps";
import { getRole } from "@/lib/role";
import { parseJson } from "@/lib/public";
import { BidBoard } from "./BidBoard";
import { getFeeSettings } from "@/lib/settings";
import { getDemoContractor } from "@/lib/identity";
import { tierFor } from "@/lib/trust";
import { getSiteFeatures } from "@/lib/sitefeatures";
import { GOV_ROLE } from "@/lib/samples";

export default async function BidsPage() {
  const role = await getRole();
  const [fees, me, pool] = await Promise.all([
    getFeeSettings(),
    getDemoContractor(),
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, select: { id: true, legalName: true, primaryTrade: true, badgesJson: true } }),
  ]);
  const myRefs = me ? await prisma.contractorReference.count({ where: { contractorId: me.id, verified: true } }) : 0;
  const myTier = me ? tierFor({ ...me, verifiedReferences: myRefs }).tier : undefined;
  const { govBids } = await getSiteFeatures();
  const [digest, jobs] = await Promise.all([
    govBids ? prisma.municipalBidDigest.findMany({ orderBy: { closeDate: "asc" } }) : Promise.resolve([]),
    prisma.jobPosting.findMany({
      where: { status: "OPEN", ...(govBids ? {} : { buyer: { role: { not: GOV_ROLE } } }) },
      orderBy: { createdAt: "desc" },
      include: { buyer: { select: { orgName: true } }, _count: { select: { bids: true } } },
    }),
  ]);
  return (
    <>
    {role !== "BUYER_MUNICIPAL" && <ProcessSteps flow="contractor" current={2} />}
    <BidBoard
      role={role}
      fees={fees}
      me={me ? { name: me.legalName, tier: myTier!, isPrime: me.usesSubcontractors } : null}
      subPool={pool.filter((p) => p.id !== me?.id).map((p) => ({ id: p.id, name: p.legalName, trade: p.primaryTrade, badges: parseJson<string[]>(p.badgesJson, []) }))}
      digest={digest.map((d) => ({ ...d, openDate: d.openDate.toISOString(), closeDate: d.closeDate.toISOString(), createdAt: d.createdAt.toISOString() }))}
      jobs={jobs.map((j) => ({
        id: j.id, title: j.title, description: j.description, tradeCategory: j.tradeCategory, zipCode: j.zipCode,
        budgetMin: j.budgetMin, budgetMax: j.budgetMax, timeline: j.timeline, requiresBond: j.requiresBond,
        requiresPrevailingWage: j.requiresPrevailingWage, preferredBadges: parseJson<string[]>(j.preferredBadgesJson, []),
        buyerOrg: j.buyer.orgName ?? "Buyer", bidCount: j._count.bids,
      }))}
    />
    </>
  );
}
