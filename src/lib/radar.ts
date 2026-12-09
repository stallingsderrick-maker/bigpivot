import { prisma } from "./prisma";
import { gateChecks } from "./gate";
import { usd } from "./fees";

export type RadarItem = { severity: "high" | "medium" | "info"; category: "Money" | "Risk" | "Growth" | "Ops"; title: string; detail: string; action?: string; link?: string };

const DAY = 86_400_000;

// Money & Risk Radar: what the Super Admin should look at right now.
export async function radarItems(): Promise<RadarItem[]> {
  const now = Date.now();
  const items: RadarItem[] = [];
  const [verified, pending, openDigest, openJobs, disputes, escrows, trials, refPool] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" } }),
    prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" } }),
    prisma.municipalBidDigest.findMany({ where: { closeDate: { gte: new Date() } } }),
    prisma.jobPosting.findMany({ where: { status: "OPEN" }, include: { _count: { select: { bids: true } } } }),
    prisma.dispute.findMany({ where: { status: { not: "RESOLVED" } }, include: { escrow: { include: { job: true } } } }),
    prisma.escrowTransaction.findMany({ where: { status: "PROOF_SUBMITTED" }, include: { job: true } }),
    prisma.contractorProfile.findMany({ where: { subscriptionStatus: "TRIAL" } }),
    prisma.contractorReference.count({ where: { claimedBuyer: false } }),
  ]);

  for (const c of verified) {
    const days = Math.ceil((c.glExpiresAt.getTime() - now) / DAY);
    if (days <= 30) items.push({ severity: days <= 14 ? "high" : "medium", category: "Risk", title: `${c.legalName}: GL insurance expires in ${days} days`, detail: "Automated renewal reminders are going out by email and SMS. If it lapses, the listing pauses automatically.", action: "Watch — no action needed unless it lapses", link: `/contractors/${c.id}` });
  }
  const tradeCount: Record<string, number> = {};
  for (const c of verified) tradeCount[c.primaryTrade] = (tradeCount[c.primaryTrade] ?? 0) + 1;
  for (const d of openDigest) {
    const have = tradeCount[d.tradeCategory] ?? 0;
    if (have < 3) items.push({ severity: "medium", category: "Growth", title: `${d.negotiationId} has only ${have} verified ${d.tradeCategory} contractor(s)`, detail: `"${d.title}" closes ${d.closeDate.toLocaleDateString()}. Buyers want 3+ qualified quotes.`, action: `Invite unverified Detroit ${d.tradeCategory} firms from the reference pool (${refPool} contacts) to get verified`, link: "/bids" });
  }
  for (const j of openJobs) if (j._count.bids < 2) items.push({ severity: "medium", category: "Growth", title: `"${j.title}" has ${j._count.bids} quote(s)`, detail: "Low competition hurts buyer trust.", action: "Nudge matching contractors (auto-dispatch already sent)", link: "/bids" });
  for (const c of pending) {
    const missing = gateChecks(c).filter((x) => !x.pass);
    const ageDays = Math.floor((now - c.createdAt.getTime()) / DAY);
    if (missing.length && ageDays >= 3) items.push({ severity: "info", category: "Money", title: `${c.legalName} stalled in onboarding (${ageDays} days)`, detail: `Missing: ${missing.map((m) => m.label).join("; ")}`, action: "$1,000 Concierge Bid-Ready offer sent automatically", link: "/ops" });
  }
  for (const d of disputes) items.push({ severity: "high", category: "Ops", title: `Dispute: ${d.escrow.job.title}`, detail: `${usd(d.escrow.totalAmount)} frozen · ${d.status.replace(/_/g, " ").toLowerCase()}`, action: "Regina decides in the Ops portal", link: "/ops" });
  for (const e of escrows) {
    const days = e.inspectionWindowEndsAt ? Math.ceil((e.inspectionWindowEndsAt.getTime() - now) / DAY) : 0;
    items.push({ severity: "info", category: "Money", title: `${usd(e.platformFeeAmount)} fee releases in ${days} day(s)`, detail: `"${e.job.title}" is in its inspection window.`, link: `/escrow/${e.id}` });
  }
  const soon = trials.filter((t) => t.trialEndsAt && t.trialEndsAt.getTime() - now < 14 * DAY);
  if (soon.length) items.push({ severity: "info", category: "Money", title: `${soon.length} BIGPIVOT60 trial(s) end within 14 days`, detail: soon.map((t) => t.legalName).join(", "), action: "Consider a check-in message highlighting matched bids they received" });
  const order = { high: 0, medium: 1, info: 2 };
  return items.sort((a, b) => order[a.severity] - order[b.severity]);
}

// Curated competitor & procurement brief. This is a static briefing written for the demo
// (no live web access in this app). Verify specifics before acting on them.
export const RADAR_BRIEF = {
  updated: "2026-12-09",
  competitors: [
    { name: "Thumbtack", model: "Pay-per-lead marketplace; pros pay for leads whether or not they win.", gap: "No compliance gating, no escrow, no municipal procurement fit.", ourEdge: "Verified-only bidding + escrow: buyers trust it, pros only pay on completed work." },
    { name: "Angi (incl. HomeAdvisor)", model: "Lead fees + advertising; residential focus.", gap: "Weak on B2G paperwork (W-9, COI, LARA, Davis-Bacon).", ourEdge: "Bid-ready packets, sub-tier COI vault, government-grade capability statements." },
    { name: "Housing Agency Marketplace", model: "Procurement marketplace serving public housing agencies.", gap: "Built for agencies buying products/services nationally; not a local verified-trades network.", ourEdge: "Hyper-local Detroit bench, Section 3 participation reporting, reference-driven growth." },
  ],
  procurement: [
    "Davis-Bacon: DOL's updated regulations (effective Oct 2023) broadened coverage and wage determinations — keep certified payroll templates current.",
    "HUD Section 3: the 2020 final rule measures labor hours worked by Section 3 workers — our participation stats map well to agency reporting.",
    "IRS Form W-9 was revised in March 2024 — buyers increasingly reject older revisions.",
    "City of Detroit and DHC publish solicitations through their own portals; vendors must register there to respond. Our bid digest helps contractors find and prepare, not submit.",
  ],
  ideas: [
    "Offer a 'Section 3 participation report' PDF to DHC — makes our trust ledger a reporting tool they need.",
    "Charge Elite subscribers $99/mo with priority placement; current data suggests fast responders win more.",
    "Partner with a factoring company so Net-45 municipal invoices don't scare small contractors away.",
  ],
};
