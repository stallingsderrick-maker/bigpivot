import { prisma } from "./prisma";
import { ensureMarineSamples } from "./marine/samples";
import { runMarineAutomations } from "./marine/automations";
import { simplifyDemoData } from "./simplify";
import { payoutEscrow } from "./payments";
import { ensurePrivateSamples } from "./samples";
import { notify } from "./notify";
import { audit } from "./audit";
import { gateChecks } from "./gate";
import { getStatus, setStatus } from "./status";
import { refreshBidFeed } from "./bidfeed";
import { usd, PRICING } from "./fees";
import { moduleOwnerAudience } from "./rollouts";
import { runScheduledPulses } from "./pulses";

const DAY = 86_400_000;

export type AutomationReport = { ranAt: string; actions: string[] };

// The zero-touch engine. Runs every few minutes from src/instrumentation.ts while the server
// is up, and on demand from /api/cron (for an external scheduler) and admin pages.
export async function runAutomations({ force = false } = {}): Promise<AutomationReport> {
  await ensurePrivateSamples();
  await simplifyDemoData();
  await ensureMarineSamples();
  const last = await getStatus<AutomationReport>("automations.lastRun");
  if (!force && last && Date.now() - last.updatedAt.getTime() < 60_000) return last.value;

  const now = new Date();
  const actions: string[] = [];

  // 1) Auto-release escrow after the inspection window with no dispute
  const due = await prisma.escrowTransaction.findMany({
    where: { status: "PROOF_SUBMITTED", inspectionWindowEndsAt: { lte: now } },
    include: { job: true, disputes: { where: { status: { not: "RESOLVED" } } } },
  });
  for (const e of due) {
    if (e.disputes.length) continue;
    await prisma.escrowTransaction.update({ where: { id: e.id }, data: { status: "RELEASED", releasedAt: now, releaseReason: "AUTO_INSPECTION_WINDOW" } });
    await payoutEscrow(e.id);
    await prisma.jobPosting.update({ where: { id: e.jobId }, data: { status: "COMPLETED" } });
    if (e.contractorId) await prisma.contractorProfile.update({ where: { id: e.contractorId }, data: { completedJobs: { increment: 1 } } });
    await notify({ audience: "CONTRACTOR", contractorId: e.contractorId ?? undefined, kind: "PAYOUT_RELEASED", title: "Payout released", body: `${usd(e.netPayoutAmount)} for "${e.job.title}" was released automatically after the inspection window closed with no issues.`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: `release:${e.id}` });
    await notify({ audience: "BUYER", buyerId: e.job.buyerId, kind: "PAYOUT_RELEASED", title: "Job closed out", body: `The inspection window for "${e.job.title}" ended with no issues flagged, so payment was released.`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL"], dedupeKey: `release-buyer:${e.id}` });
    await audit("automation", "escrow.auto_release", "EscrowTransaction", e.id, { amount: e.netPayoutAmount, fee: e.platformFeeAmount });
    actions.push(`Auto-released ${usd(e.netPayoutAmount)} on "${e.job.title}"`);
  }

  // 2) Insurance: renewal reminders at 30 days; suspend from search when expired (No Jack Legs)
  const verified = await prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" } });
  for (const c of verified) {
    const days = Math.ceil((c.glExpiresAt.getTime() - now.getTime()) / DAY);
    if (days < 0) {
      await prisma.contractorProfile.update({ where: { id: c.id }, data: { verificationStatus: "PENDING" } });
      await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "GL_EXPIRED", title: "Listing paused: insurance expired", body: "Your General Liability certificate expired, so your profile is hidden from search until a new ACORD 25 is uploaded.", link: "/contractor/onboarding", channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: `glexpired:${c.id}:${c.glExpiresAt.toISOString().slice(0, 10)}` });
      await notify({ audience: "OPS_DIRECTOR", kind: "GL_EXPIRED", title: `${c.legalName} paused (GL expired)`, body: "Moved back to the compliance queue automatically.", link: "/admin", dedupeKey: `glexpired-ops:${c.id}:${c.glExpiresAt.toISOString().slice(0, 10)}` });
      await audit("automation", "contractor.suspended_gl_expired", "ContractorProfile", c.id);
      actions.push(`Paused ${c.legalName} (GL expired)`);
    } else if (days <= 30) {
      const n = await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "GL_EXPIRING", title: `Insurance expires in ${days} days`, body: `Upload your renewed ACORD 25 certificate to stay listed. Too busy? Let us handle it: /checkout/bid-ready?c=${c.id}`, link: "/contractor/onboarding", channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: `glexp:${c.id}:${c.glExpiresAt.toISOString().slice(0, 10)}` });
      if (n) actions.push(`Sent GL renewal reminder to ${c.legalName}`);
    }
  }

  // 3) Sub-tier COI vault status
  const cois = await prisma.subcontractorCOI.findMany({ include: { contractor: { select: { legalName: true } } } });
  for (const s of cois) {
    const days = (s.expiresAt.getTime() - now.getTime()) / DAY;
    const status = days < 0 ? "EXPIRED" : days < 30 ? "EXPIRING" : "ACTIVE";
    if (status !== s.status) await prisma.subcontractorCOI.update({ where: { id: s.id }, data: { status } });
    if (status !== "ACTIVE") {
      await notify({ audience: "CONTRACTOR", contractorId: s.contractorId, kind: "SUB_COI", title: `Sub COI ${status.toLowerCase()}: ${s.subCompanyName}`, body: `Request a new certificate from ${s.subCompanyName} (${s.trade}).`, link: "/contractor", channels: ["IN_APP", "EMAIL"], dedupeKey: `subcoi:${s.id}:${status}` });
    }
  }

  // 4) Stalled onboarding → automatic Concierge Bid-Ready offer
  const stalled = await prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING", createdAt: { lte: new Date(now.getTime() - 3 * DAY) } } });
  for (const c of stalled) {
    const missing = gateChecks(c).filter((x) => !x.pass);
    if (!missing.length) continue;
    const n = await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "BID_READY_OFFER", title: "Stuck on paperwork? We'll do it for you", body: `You're missing ${missing.length} item(s): ${missing.map((m) => m.label).join("; ")}. 1-click: we organize everything for ${usd(PRICING.conciergeOrganized)}.`, link: `/checkout/bid-ready?c=${c.id}`, channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: `bidready:${c.id}` });
    if (n) actions.push(`Offered Bid-Ready concierge to ${c.legalName}`);
  }

  // 5) Coverage gaps: open opportunities with < 3 verified contractors in that trade
  const counts = await prisma.contractorProfile.groupBy({ by: ["primaryTrade"], where: { verificationStatus: "VERIFIED" }, _count: true });
  const byTrade = Object.fromEntries(counts.map((c) => [c.primaryTrade, c._count]));
  const openDigest = await prisma.municipalBidDigest.findMany({ where: { closeDate: { gte: now } } });
  for (const d of openDigest) {
    const have = byTrade[d.tradeCategory] ?? 0;
    if (have < 3) {
      const pool = await prisma.contractorReference.count({ where: { claimedBuyer: false } });
      await notify({ audience: "SUPER_ADMIN", kind: "COVERAGE_GAP", title: `${d.negotiationId}: only ${have} verified ${d.tradeCategory} contractor(s)`, body: `"${d.title}" closes ${d.closeDate.toLocaleDateString()}. Suggest inviting Detroit ${d.tradeCategory} firms from the reference pool (${pool} contacts) to get verified.`, link: "/admin", dedupeKey: `gap:${d.id}` });
    }
  }

  // 6) Energy pulses (Monday bid drop, seasonal wake-up, low-competition nudge, 24-hr closing countdown, leaderboard)
  actions.push(...(await runScheduledPulses()));

  // 7) Trials ending → auto-convert (simulated charge until Stripe is connected)
  const trials = await prisma.contractorProfile.findMany({ where: { subscriptionStatus: "TRIAL", trialEndsAt: { lte: now } } });
  for (const c of trials) {
    await prisma.contractorProfile.update({ where: { id: c.id }, data: { subscriptionStatus: "ACTIVE" } });
    await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "TRIAL_CONVERTED", title: "Your free trial ended", body: `Your membership continues at ${usd(c.subscriptionPrice)}/mo.`, channels: ["IN_APP", "EMAIL"], dedupeKey: `trialconv:${c.id}` });
    actions.push(`Converted trial for ${c.legalName}`);
  }

  // 8) Disputes: once both sides respond (or 72 hrs pass), route to Ops with a summary
  const disputes = await prisma.dispute.findMany({ where: { status: "EVIDENCE_REQUESTED" }, include: { escrow: { include: { job: true } } } });
  for (const d of disputes) {
    const both = d.buyerEvidence && d.contractorEvidence;
    const timedOut = now.getTime() - d.createdAt.getTime() > 3 * DAY;
    if (!both && !timedOut) continue;
    const summary = buildDisputeSummary(d.reason, d.buyerEvidence, d.contractorEvidence, d.escrow.job.title, d.escrow.totalAmount, timedOut && !both);
    await prisma.dispute.update({ where: { id: d.id }, data: { status: "READY_FOR_REVIEW", summary } });
    await notify({ audience: await moduleOwnerAudience("disputes"), kind: "DISPUTE_READY", title: `Dispute ready for decision: ${d.escrow.job.title}`, body: summary.slice(0, 240), link: "/admin", channels: ["IN_APP", "EMAIL"], dedupeKey: `dispute-ready:${d.id}` });
    actions.push(`Routed dispute on "${d.escrow.job.title}" to Ops`);
  }

  await refreshBidFeed();

  actions.push(...(await runMarineAutomations().catch((e) => { console.error("[marine automations]", e); return [] as string[]; })));
  const report = { ranAt: now.toISOString(), actions };
  await setStatus("automations.lastRun", report);
  if (actions.length) await audit("automation", "automations.run", "", "", { actions });
  return report;
}

export function buildDisputeSummary(reason: string, buyer: string, contractor: string, job: string, amount: number, timedOut: boolean) {
  return [
    `Job: ${job} (${usd(amount)} held in escrow, funds frozen).`,
    `Issue raised: ${reason}`,
    `Buyer evidence: ${buyer || "(none submitted)"}`,
    `Contractor response: ${contractor || "(none submitted)"}`,
    timedOut ? "One side did not respond within 72 hours." : "Both sides have responded.",
    "Options: release to contractor, refund buyer, or split.",
  ].join("\n");
}
