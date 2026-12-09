import { prisma } from "@/lib/prisma";
import { getRole } from "@/lib/role";
import { parseJson } from "@/lib/public";
import { BidBoard } from "./BidBoard";

export default async function BidsPage() {
  const role = await getRole();
  const [digest, jobs] = await Promise.all([
    prisma.municipalBidDigest.findMany({ orderBy: { closeDate: "asc" } }),
    prisma.jobPosting.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      include: { buyer: { select: { orgName: true } }, _count: { select: { bids: true } } },
    }),
  ]);
  return (
    <BidBoard
      role={role}
      digest={digest.map((d) => ({ ...d, openDate: d.openDate.toISOString(), closeDate: d.closeDate.toISOString(), createdAt: d.createdAt.toISOString() }))}
      jobs={jobs.map((j) => ({
        id: j.id, title: j.title, description: j.description, tradeCategory: j.tradeCategory, zipCode: j.zipCode,
        budgetMin: j.budgetMin, budgetMax: j.budgetMax, timeline: j.timeline, requiresBond: j.requiresBond,
        requiresPrevailingWage: j.requiresPrevailingWage, preferredBadges: parseJson<string[]>(j.preferredBadgesJson, []),
        buyerOrg: j.buyer.orgName ?? "Buyer", bidCount: j._count.bids,
      }))}
    />
  );
}
