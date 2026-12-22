import { prisma } from "./prisma";
import { getStatus, setStatus } from "./status";

// One-time cleanup of the sample data: a few simple, believable records on each side.
// Only touches records that came from the demo seed (".demo" emails / known sample names) — real sign-ups are never removed.
const KEEP = ["Corktown Builders Group LLC", "Greater Detroit Plumbing & Drain LLC", "Wolverine Power & Light LLC", "Belle Isle Grounds & Snow LLC"];
const SAMPLE_PENDING_REMOVE = ["New Center Low Voltage LLC"];
const GOV_BUYERS = ["procurement@dhc.demo", "facilities@detroit.demo", "ops@uprep.demo"];
const DROP_PRIVATE = ["Rental duplex — furnace & AC replacement", "Two-flat roof tear-off & reshingle", "Cameras & door entry for 24-unit apartment building"];
// Toned-down, realistic numbers for the remaining sample pros
const MODEST: Record<string, { googleReviewCount: number; completedJobs: number; yearsInBusiness: number; glCoverageAmount: number }> = {
  "Corktown Builders Group LLC": { googleReviewCount: 23, completedJobs: 9, yearsInBusiness: 7, glCoverageAmount: 2000000 },
  "Greater Detroit Plumbing & Drain LLC": { googleReviewCount: 17, completedJobs: 6, yearsInBusiness: 5, glCoverageAmount: 1000000 },
  "Wolverine Power & Light LLC": { googleReviewCount: 12, completedJobs: 4, yearsInBusiness: 4, glCoverageAmount: 1000000 },
  "Belle Isle Grounds & Snow LLC": { googleReviewCount: 9, completedJobs: 3, yearsInBusiness: 3, glCoverageAmount: 1000000 },
};

export async function simplifyDemoData() {
  if (await getStatus("demo.simplified.v1")) return;
  const seeded = await prisma.contractorProfile.findMany({ where: { user: { email: { endsWith: "@contractor.demo" } } }, select: { id: true, legalName: true } });
  const remove = seeded.filter((c) => !KEEP.includes(c.legalName)).map((c) => c.id);
  const pend = await prisma.contractorProfile.findMany({ where: { legalName: { in: SAMPLE_PENDING_REMOVE }, userId: null }, select: { id: true } });
  remove.push(...pend.map((p) => p.id));

  // Jobs: drop government sample jobs, a few private samples, and any job tied to a removed pro.
  const jobs = await prisma.jobPosting.findMany({ select: { id: true, title: true, buyer: { select: { email: true } }, escrows: { select: { contractorId: true } } } });
  const dropJobs = jobs.filter((j) =>
    GOV_BUYERS.includes(j.buyer.email) || DROP_PRIVATE.includes(j.title) || j.escrows.some((e) => e.contractorId && remove.includes(e.contractorId)),
  ).map((j) => j.id);
  await prisma.jobPosting.deleteMany({ where: { id: { in: dropJobs } } });
  await prisma.escrowTransaction.deleteMany({ where: { contractorId: { in: remove } } });
  await prisma.referral.deleteMany({ where: { referrerContractorId: { in: remove } } });
  await prisma.notification.deleteMany({ where: { OR: [{ contractorId: { in: remove } }, { createdAt: { lt: new Date() }, kind: { notIn: ["NEW_APPLICANT", "BID_READY_STARTED", "MISSING_ITEMS"] } }] } });
  const users = await prisma.contractorProfile.findMany({ where: { id: { in: remove } }, select: { userId: true } });
  await prisma.contractorProfile.deleteMany({ where: { id: { in: remove } } });
  await prisma.user.deleteMany({ where: { id: { in: users.map((u) => u.userId).filter((x): x is string => !!x) } } });

  for (const [name, v] of Object.entries(MODEST)) await prisma.contractorProfile.updateMany({ where: { legalName: name }, data: v });

  // Make sure the property manager's open job has two quotes to compare.
  const job = await prisma.jobPosting.findFirst({ where: { title: "Continental — 12-Unit Turn Plumbing Package" } });
  if (job) {
    const pros = await prisma.contractorProfile.findMany({ where: { legalName: { in: ["Greater Detroit Plumbing & Drain LLC", "Corktown Builders Group LLC"] } } });
    const quotes: Record<string, { amount: number; timelineEstimate: string; notes: string }> = {
      "Greater Detroit Plumbing & Drain LLC": { amount: 4150, timelineEstimate: "8 days", notes: "Fixtures included. Camera report for each stack." },
      "Corktown Builders Group LLC": { amount: 4600, timelineEstimate: "10 days", notes: "Can also patch drywall behind fixtures if needed." },
    };
    for (const p of pros) {
      if (await prisma.bidSubmission.findFirst({ where: { jobId: job.id, contractorId: p.id } })) continue;
      await prisma.bidSubmission.create({ data: { jobId: job.id, contractorId: p.id, ...quotes[p.legalName] } });
    }
  }
  await setStatus("demo.simplified.v1", { at: new Date().toISOString(), removedContractors: remove.length, removedJobs: dropJobs.length });
}
