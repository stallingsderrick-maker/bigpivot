import { prisma } from "./prisma";
import { gateChecks } from "./gate";
import { usd } from "./fees";
import { getRollouts, MODULES } from "./rollouts";

export type RadarItem = { severity: "high" | "medium" | "info"; category: "Money" | "Risk" | "Growth" | "Ops" | "Workflow"; title: string; detail: string; action?: string; link?: string };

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
    if (missing.length && ageDays >= 3) items.push({ severity: "info", category: "Money", title: `${c.legalName} stalled in onboarding (${ageDays} days)`, detail: `Missing: ${missing.map((m) => m.label).join("; ")}`, action: "$1,000 Concierge Bid-Ready offer sent automatically", link: "/admin" });
  }
  for (const d of disputes) items.push({ severity: "high", category: "Ops", title: `Dispute: ${d.escrow.job.title}`, detail: `${usd(d.escrow.totalAmount)} frozen · ${d.status.replace(/_/g, " ").toLowerCase()}`, action: "Decide in the Dispute Desk (Architect drawer)", link: "/admin" });
  for (const e of escrows) {
    const days = e.inspectionWindowEndsAt ? Math.ceil((e.inspectionWindowEndsAt.getTime() - now) / DAY) : 0;
    items.push({ severity: "info", category: "Money", title: `${usd(e.platformFeeAmount)} fee releases in ${days} day(s)`, detail: `"${e.job.title}" is in its inspection window.`, link: `/escrow/${e.id}` });
  }
  const soon = trials.filter((t) => t.trialEndsAt && t.trialEndsAt.getTime() - now < 14 * DAY);
  if (soon.length) items.push({ severity: "info", category: "Money", title: `${soon.length} BIGPIVOT60 trial(s) end within 14 days`, detail: soon.map((t) => t.legalName).join(", "), action: "Consider a check-in message highlighting matched bids they received" });
  items.push(...(await workflowInsights()));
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

// Shadow workflow insights: watches admin review bottlenecks and how Regina works, so Derrick can
// unveil the right back-pocket module at the right moment.
export async function workflowInsights(): Promise<RadarItem[]> {
  const out: RadarItem[] = [];
  const now = Date.now();
  const [rollouts, pending, unverifiedRefs, openDisputes, reginaEvents, verifiedEvents] = await Promise.all([
    getRollouts(),
    prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" }, select: { legalName: true, createdAt: true } }),
    prisma.contractorReference.count({ where: { verified: false, createdAt: { lte: new Date(now - 5 * DAY) } } }),
    prisma.dispute.count({ where: { status: { not: "RESOLVED" } } }),
    prisma.auditEvent.findMany({ where: { actor: "Regina", createdAt: { gte: new Date(now - 7 * DAY) } }, select: { action: true } }),
    prisma.auditEvent.findMany({ where: { action: "contractor.verified", createdAt: { gte: new Date(now - 30 * DAY) } }, select: { entityId: true, createdAt: true } }),
  ]);
  const old = pending.filter((p) => now - p.createdAt.getTime() > 2 * DAY);
  if (old.length) {
    out.push({ severity: old.length >= 3 ? "medium" : "info", category: "Workflow", title: `Review bottleneck: ${old.length} compliance packet(s) waiting 48+ hrs`, detail: `Oldest: ${old.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0].legalName}.`, action: rollouts.copilot ? "Co-Pilot is already on Regina's view — she can ask it to pre-check packets" : `Consider unveiling "${MODULES.copilot.label}" to Regina so it can pre-check packets for her`, link: "/admin" });
  }
  if (unverifiedRefs >= 2 && !rollouts.references) out.push({ severity: "info", category: "Workflow", title: `${unverifiedRefs} reference checks stuck 5+ days`, detail: "These hold contractors back from verification.", action: `Unveil "${MODULES.references.label}" to Regina so she can resend or phone-verify them` });
  if (openDisputes && !rollouts.disputes) out.push({ severity: "info", category: "Workflow", title: `${openDisputes} dispute(s) are routed to you`, detail: "Disputes go to Derrick until the Dispute Desk is rolled out.", action: `Unveil "${MODULES.disputes.label}" to Regina when you're ready to hand these off` });
  const counts: Record<string, number> = {};
  for (const e of reginaEvents) counts[e.action] = (counts[e.action] ?? 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 5) out.push({ severity: "info", category: "Workflow", title: `Regina did "${top[0].replace(/[._]/g, " ")}" ${top[1]}× this week`, detail: "Repetitive manual work is a good candidate for automation.", action: "Ask the Co-Pilot to draft an automation for it (Request UI/Feature Change)" });
  if (verifiedEvents.length) {
    const profiles = await prisma.contractorProfile.findMany({ where: { id: { in: verifiedEvents.map((v) => v.entityId) } }, select: { id: true, createdAt: true } });
    const lat = verifiedEvents.map((v) => { const p = profiles.find((x) => x.id === v.entityId); return p ? (v.createdAt.getTime() - p.createdAt.getTime()) / 3_600_000 : null; }).filter((x): x is number => x !== null);
    if (lat.length) out.push({ severity: "info", category: "Workflow", title: `Average approval time: ${Math.round(lat.reduce((a, b) => a + b, 0) / lat.length)} hrs`, detail: `Across ${lat.length} approval(s) in the last 30 days.` });
  }
  return out;
}
