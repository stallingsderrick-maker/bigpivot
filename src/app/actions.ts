"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { maskEin, passesGate } from "@/lib/gate";
import type { DemoRole } from "@/lib/constants";
import { PRICING, feeBreakdown, usd } from "@/lib/fees";
import { getRole, requireRole } from "@/lib/role";
import { getFeeSettings, setSetting, validateSetting, SETTING_DEFS } from "@/lib/settings";
import { SESSION_COOKIE, checkPassword, createSessionToken, PRIVILEGED, type PrivilegedRole } from "@/lib/session";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { scrubContactInfo } from "@/lib/mask";
import { getDemoBuyer, getDemoContractor } from "@/lib/identity";
import { tierFor } from "@/lib/trust";
import { runAutomations } from "@/lib/automations";
import { importDigestCsv } from "@/lib/digest";
import { estimateScope, type ScopeAnswers } from "@/lib/estimator";
import { openGithubIssue } from "@/lib/github";

const refresh = (...paths: string[]) => paths.forEach((p) => revalidatePath(p));

// ---------------------------------------------------------------- roles & sessions
export async function setRole(role: DemoRole) {
  const c = await cookies();
  c.delete(SESSION_COOKIE); // switching to a public demo role signs out of admin/ops
  c.set("bp_role", role, { path: "/", httpOnly: false, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function login(_: unknown, form: FormData) {
  const role = String(form.get("role")) as PrivilegedRole;
  const password = String(form.get("password") ?? "");
  if (!(role in PRIVILEGED)) return { error: "Choose an account." };
  if (!checkPassword(role, password)) {
    await audit("anonymous", "auth.failed_login", "role", role);
    return { error: "Incorrect password." };
  }
  const c = await cookies();
  c.set(SESSION_COOKIE, createSessionToken(role), { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 86400 });
  await audit(PRIVILEGED[role].name, "auth.login", "role", role);
  redirect(role === "SUPER_ADMIN" ? "/admin" : "/ops");
}

export async function logout() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
  c.set("bp_role", "PUBLIC", { path: "/" });
  redirect("/");
}

export async function setTheme(theme: "light" | "dark") {
  const c = await cookies();
  c.set("bp_theme", theme, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
}

const actorName = (r: DemoRole) => (r === "SUPER_ADMIN" ? "Derrick" : r === "OPS_DIRECTOR" ? "Regina" : r === "CONTRACTOR" ? "Corktown Builders (demo contractor)" : r === "BUYER_MUNICIPAL" ? "DHC (demo buyer)" : "visitor");

// ---------------------------------------------------------------- contractor: quotes & teaming
export async function submitQuote(input: { jobId: string; amount: number; timelineEstimate: string; notes: string; team?: { contractorId: string; splitPercent: number }[] }) {
  if ((await getRole()) !== "CONTRACTOR") return { ok: false, error: "Switch to the Verified Contractor role to submit a quote." };
  const c = await getDemoContractor();
  if (!c || c.verificationStatus !== "VERIFIED" || !passesGate(c)) return { ok: false, error: "No Jack Legs gate: only verified contractors may bid." };
  if (!input.amount || input.amount <= 0) return { ok: false, error: "Enter a valid amount." };
  const team = (input.team ?? []).filter((t) => t.contractorId && t.splitPercent > 0);
  if (team.length && !c.usesSubcontractors) return { ok: false, error: "Only Prime GCs with the Sub-Tier COI Vault can team on bids." };
  if (team.reduce((s, t) => s + t.splitPercent, 0) >= 100) return { ok: false, error: "Sub splits must total less than 100%." };
  for (const t of team) {
    const sub = await prisma.contractorProfile.findUnique({ where: { id: t.contractorId } });
    if (!sub || sub.verificationStatus !== "VERIFIED") return { ok: false, error: "Team members must be verified platform contractors." };
  }
  const scrub = scrubContactInfo(input.notes);
  const bid = await prisma.bidSubmission.create({
    data: {
      jobId: input.jobId, contractorId: c.id, amount: Math.round(input.amount), timelineEstimate: input.timelineEstimate || "TBD", notes: scrub.text,
      team: { create: team.map((t) => ({ contractorId: t.contractorId, splitPercent: t.splitPercent })) },
    },
    include: { job: true },
  });
  await notify({ audience: "BUYER", buyerId: bid.job.buyerId, kind: "NEW_QUOTE", title: `New verified quote: ${usd(bid.amount)}`, body: `${bid.job.title} — ${team.length ? `prime + ${team.length} certified sub(s)` : "single contractor"}.`, link: "/buyer", channels: ["IN_APP", "EMAIL"] });
  await audit(actorName("CONTRACTOR"), "bid.submitted", "BidSubmission", bid.id, { amount: bid.amount, team: team.length, contactScrubbed: scrub.hits });
  refresh("/bids", "/buyer", "/contractor");
  return { ok: true, scrubbed: scrub.hits };
}

// ---------------------------------------------------------------- onboarding & references
export type OnboardingInput = {
  legalName: string; dbaName: string; entityType: string; primaryTrade: string; ein: string; w9Rev2024: boolean;
  bankAccountName: string; laraLicenseNumber: string; glCoverageAmount: number; glExpiresAt: string;
  additionalInsured: string; net45Capacity: boolean; usesSubcontractors: boolean; hasPerformanceBond: boolean;
  davisBaconReady: boolean; hudCapitalFundReady: boolean; badges: string[]; zipCode: string; bio: string;
  promoCode: string; referredByToken?: string;
  subs: { subCompanyName: string; trade: string; glPolicyNumber: string; expiresAt: string }[];
  references: { contactName: string; companyName: string; email: string; phone: string; projectSummary: string }[];
};

export async function submitOnboarding(input: OnboardingInput) {
  const refs = input.references.filter((r) => r.contactName && r.email);
  if (refs.length < 3) return { ok: false as const, error: "At least 3 commercial/GC references are required." };
  if (!input.legalName) return { ok: false as const, error: "Legal name is required." };
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bankNameMatch = !!input.bankAccountName && (norm(input.bankAccountName) === norm(input.legalName) || (!!input.dbaName && norm(input.bankAccountName) === norm(input.dbaName)));
  const promoApplied = input.promoCode.trim().toUpperCase() === PRICING.promoCode;

  const profile = await prisma.contractorProfile.create({
    data: {
      legalName: input.legalName, dbaName: input.dbaName || null, entityType: input.entityType, primaryTrade: input.primaryTrade,
      einMasked: maskEin(input.ein), // raw EIN is never persisted
      laraLicenseNumber: input.laraLicenseNumber, laraVerified: /^MI-[A-Z]{3,4}-\d{6,8}$/.test(input.laraLicenseNumber),
      glCoverageAmount: input.glCoverageAmount, glExpiresAt: new Date(input.glExpiresAt || Date.now()),
      additionalInsuredEntities: input.additionalInsured, usesSubcontractors: input.usesSubcontractors,
      hasPerformanceBond: input.hasPerformanceBond, davisBaconReady: input.davisBaconReady, hudCapitalFundReady: input.hudCapitalFundReady,
      net45Capacity: input.net45Capacity, w9OnFile: input.w9Rev2024, bankNameMatch, badgesJson: JSON.stringify(input.badges),
      bio: input.bio, zipCode: input.zipCode || "48201", verificationStatus: "PENDING",
      subscriptionStatus: promoApplied ? "TRIAL" : "NONE", trialEndsAt: promoApplied ? new Date(Date.now() + PRICING.promoTrialDays * 86_400_000) : null,
      referredByToken: input.referredByToken || null,
      subCOIs: input.usesSubcontractors
        ? { create: input.subs.filter((s) => s.subCompanyName).map((s) => {
            const exp = new Date(s.expiresAt || Date.now());
            const daysLeft = (exp.getTime() - Date.now()) / 86_400_000;
            return { ...s, expiresAt: exp, status: daysLeft < 0 ? "EXPIRED" : daysLeft < 30 ? "EXPIRING" : "ACTIVE" };
          }) }
        : undefined,
      references: { create: refs.map((r) => ({ ...r, verificationToken: randomBytes(12).toString("hex") })) },
    },
    include: { references: { select: { contactName: true, companyName: true, verificationToken: true, email: true } } },
  });
  for (const r of profile.references) {
    await notify({ audience: "BUYER", kind: "REFERENCE_REQUEST", title: `Reference request from ${input.legalName}`, body: `Email to ${r.email}: please confirm past work at /verify-reference/${r.verificationToken}`, link: `/verify-reference/${r.verificationToken}`, channels: ["EMAIL"] });
  }
  // Referral reward: a peer contractor who came in through a reference link credits the referrer
  if (input.referredByToken) {
    const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: input.referredByToken } });
    if (ref) {
      await prisma.contractorProfile.update({ where: { id: ref.contractorId }, data: { referralCredits: { increment: 1 } } });
      await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_CREDIT", title: "You earned a free month", body: `${input.legalName} joined through your reference link.`, channels: ["IN_APP", "EMAIL"] });
    }
  }
  await notify({ audience: "OPS_DIRECTOR", kind: "NEW_APPLICANT", title: `New compliance packet: ${input.legalName}`, body: `${input.primaryTrade} · ${passesGate(profile) ? "all automated checks passed" : "needs review"}`, link: "/ops", channels: ["IN_APP", "EMAIL"] });
  await audit(input.legalName, "contractor.applied", "ContractorProfile", profile.id, { gatePass: passesGate(profile), promoApplied });
  refresh("/admin", "/ops");
  return { ok: true as const, id: profile.id, references: profile.references.map((r) => ({ contactName: r.contactName, companyName: r.companyName, verificationToken: r.verificationToken })), promoApplied, gatePass: passesGate(profile) };
}

export async function verifyReference(token: string, rating: number, comment: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  await prisma.contractorReference.update({ where: { id: ref.id }, data: { verified: true, rating, comment } });
  await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERENCE_VERIFIED", title: "Reference verified ✓", body: `${ref.contactName} (${ref.companyName}) confirmed your work — your Trust Score went up.`, channels: ["IN_APP", "EMAIL"] });
  await audit(ref.contactName, "reference.verified", "ContractorReference", ref.id, { rating });
  refresh(`/contractors/${ref.contractorId}`, "/ops");
  return { ok: true };
}

export async function claimBuyerAccount(token: string, orgName: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  if (!ref.claimedBuyer) {
    await prisma.contractorReference.update({ where: { id: ref.id }, data: { claimedBuyer: true } });
    await prisma.contractorProfile.update({ where: { id: ref.contractorId }, data: { referralCredits: { increment: 1 } } });
    await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_CREDIT", title: "You earned a free month", body: `${ref.companyName} opened a buyer account through your reference.`, channels: ["IN_APP", "EMAIL"] });
  }
  await prisma.user.upsert({ where: { email: ref.email }, update: {}, create: { email: ref.email, name: ref.contactName, role: "BUYER_COMMERCIAL", orgName: orgName || ref.companyName } });
  await audit(ref.contactName, "reference.claimed_buyer", "ContractorReference", ref.id, { orgName });
  refresh("/admin", "/ops");
  return { ok: true };
}

// ---------------------------------------------------------------- buyer: scope → estimate → dispatch
export async function previewEstimate(answers: ScopeAnswers) {
  return estimateScope(answers);
}

export async function createJobFromScope(answers: ScopeAnswers, edits: { title: string; description: string; budgetMin: number; budgetMax: number }) {
  const est = await estimateScope(answers);
  const buyer = await getDemoBuyer();
  if (!buyer) return { ok: false as const, error: "No buyer account." };
  if (!edits.title) return { ok: false as const, error: "Title is required." };
  const job = await prisma.jobPosting.create({
    data: {
      buyerId: buyer.id, title: edits.title, description: edits.description, tradeCategory: answers.trade, buildingType: answers.buildingType,
      fundingSource: answers.fundingSource, zipCode: answers.zipCode || "48201", budgetMin: edits.budgetMin, budgetMax: edits.budgetMax,
      timeline: answers.timeline || "Flexible", requiresBond: est.requirements.bond, requiresPrevailingWage: est.requirements.davisBacon,
      requiresSection3: est.requirements.section3, preferredBadgesJson: JSON.stringify(est.requirements.section3 ? ["HUD Section 3", "Detroit-Based"] : ["Detroit-Based"]),
      closesAt: new Date(Date.now() + 10 * 86_400_000),
    },
  });
  // Auto-dispatch to verified matching trades
  const matches = await prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED", primaryTrade: answers.trade } });
  const eligible = matches.filter((m) => (!est.requirements.bond || m.hasPerformanceBond) && (!est.requirements.davisBacon || m.davisBaconReady));
  for (const m of eligible) {
    await notify({ audience: "CONTRACTOR", contractorId: m.id, kind: "MATCHED_SCOPE", title: `New matched scope: ${edits.title}`, body: `${usd(edits.budgetMin)}–${usd(edits.budgetMax)} · ${answers.zipCode}`, link: "/bids", channels: ["IN_APP", "EMAIL", "SMS"] });
  }
  await audit(actorName("BUYER_MUNICIPAL"), "job.posted", "JobPosting", job.id, { trade: answers.trade, dispatched: eligible.length, requirements: est.requirements });
  refresh("/bids", "/buyer");
  return { ok: true as const, id: job.id, dispatched: eligible.length, midpoint: Math.round((edits.budgetMin + edits.budgetMax) / 2) };
}

// ---------------------------------------------------------------- escrow lifecycle
export async function acceptBidAndFund(bidId: string, depositPct: number) {
  if ((await getRole()) !== "BUYER_MUNICIPAL") return { ok: false, error: "Switch to the Municipal Buyer role." };
  const bid = await prisma.bidSubmission.findUnique({ where: { id: bidId }, include: { job: true, team: true, contractor: { include: { references: { where: { verified: true } } } } } });
  if (!bid) return { ok: false, error: "Quote not found." };
  const s = await getFeeSettings();
  const t = tierFor({ ...bid.contractor, verifiedReferences: bid.contractor.references.length });
  const fb = feeBreakdown(bid.amount, depositPct, s, t.tier);
  const splits = bid.team.map((m) => ({ contractorId: m.contractorId, percent: m.splitPercent, amount: Math.round((fb.net * m.splitPercent) / 100) }));
  const esc = await prisma.escrowTransaction.create({
    data: { jobId: bid.jobId, contractorId: bid.contractorId, totalAmount: bid.amount, depositAmount: fb.deposit, platformFeePercent: fb.pct, platformFeeAmount: fb.fee, netPayoutAmount: fb.net, status: "FUNDED", splitsJson: JSON.stringify(splits) },
  });
  await prisma.bidSubmission.update({ where: { id: bid.id }, data: { status: "AWARDED" } });
  await prisma.bidSubmission.updateMany({ where: { jobId: bid.jobId, id: { not: bid.id } }, data: { status: "DECLINED" } });
  await prisma.jobPosting.update({ where: { id: bid.jobId }, data: { status: "IN_PROGRESS" } });
  await notify({ audience: "CONTRACTOR", contractorId: bid.contractorId, kind: "ESCROW_FUNDED", title: "You won the job — deposit funded", body: `${bid.job.title}: ${usd(bid.amount)} is secured in escrow. Buyer contact details are now unlocked.`, link: `/escrow/${esc.id}`, channels: ["IN_APP", "EMAIL", "SMS"] });
  for (const sp of splits) await notify({ audience: "CONTRACTOR", contractorId: sp.contractorId, kind: "ESCROW_FUNDED", title: "Team bid awarded", body: `Your ${sp.percent}% sub share (${usd(sp.amount)}) on ${bid.job.title} is secured in escrow.`, link: `/escrow/${esc.id}`, channels: ["IN_APP", "EMAIL"] });
  await audit(actorName("BUYER_MUNICIPAL"), "escrow.funded", "EscrowTransaction", esc.id, { amount: bid.amount, feePct: fb.pct });
  refresh("/buyer", "/contractor", "/admin");
  return { ok: true, escrowId: esc.id };
}

export async function fundEscrowPreview(input: { total: number; depositPct: number }) {
  // Checkout preview page: records a funded escrow on the first open job (demo)
  const j = await prisma.jobPosting.findFirst({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" } });
  if (!j) return { ok: false };
  const fb = feeBreakdown(input.total, input.depositPct, await getFeeSettings());
  const tx = await prisma.escrowTransaction.create({ data: { jobId: j.id, totalAmount: input.total, depositAmount: fb.deposit, platformFeePercent: fb.pct, platformFeeAmount: fb.fee, netPayoutAmount: fb.net, status: "FUNDED" } });
  await audit("checkout preview", "escrow.funded", "EscrowTransaction", tx.id, { amount: input.total });
  refresh("/admin");
  return { ok: true, id: tx.id };
}

export async function submitCompletionProof(escrowId: string, beforeImage: string, afterImage: string, note: string) {
  if ((await getRole()) !== "CONTRACTOR") return { ok: false, error: "Contractor role required." };
  if (!beforeImage.startsWith("data:image/") || !afterImage.startsWith("data:image/")) return { ok: false, error: "Attach a before and an after photo." };
  if (beforeImage.length + afterImage.length > 3_000_000) return { ok: false, error: "Photos are too large." };
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { job: true } });
  if (!esc || esc.status !== "FUNDED") return { ok: false, error: "This job isn't waiting for completion proof." };
  const s = await getFeeSettings();
  const ends = new Date(Date.now() + s.inspectionDays * 86_400_000);
  await prisma.completionProof.create({ data: { escrowId, beforeImage, afterImage, note } });
  await prisma.escrowTransaction.update({ where: { id: escrowId }, data: { status: "PROOF_SUBMITTED", inspectionWindowEndsAt: ends } });
  await notify({ audience: "BUYER", buyerId: esc.job.buyerId, kind: "PROOF_UPLOADED", title: "Work marked complete — please inspect", body: `${esc.job.title}: timestamped before/after photos uploaded. Approve, or flag an issue before ${ends.toLocaleDateString()} — otherwise payment releases automatically.`, link: `/escrow/${escrowId}`, channels: ["IN_APP", "EMAIL", "SMS"] });
  await audit(actorName("CONTRACTOR"), "escrow.proof_submitted", "EscrowTransaction", escrowId);
  refresh(`/escrow/${escrowId}`, "/buyer", "/contractor");
  return { ok: true };
}

export async function approveRelease(escrowId: string) {
  const role = await getRole();
  if (role !== "BUYER_MUNICIPAL" && role !== "SUPER_ADMIN") return { ok: false, error: "Buyer role required." };
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { job: true } });
  if (!esc || !["PROOF_SUBMITTED", "FUNDED"].includes(esc.status)) return { ok: false, error: "Nothing to release." };
  await prisma.escrowTransaction.update({ where: { id: escrowId }, data: { status: "RELEASED", releasedAt: new Date(), releaseReason: role === "SUPER_ADMIN" ? "ADMIN_OVERRIDE" : "BUYER_APPROVED" } });
  await prisma.jobPosting.update({ where: { id: esc.jobId }, data: { status: "COMPLETED" } });
  if (esc.contractorId) await prisma.contractorProfile.update({ where: { id: esc.contractorId }, data: { completedJobs: { increment: 1 } } });
  await notify({ audience: "CONTRACTOR", contractorId: esc.contractorId ?? undefined, kind: "PAYOUT_RELEASED", title: "Payout released", body: `${usd(esc.netPayoutAmount)} for "${esc.job.title}" is on its way. Publish a Detroit Project Spotlight to show it off!`, link: `/escrow/${escrowId}`, channels: ["IN_APP", "EMAIL", "SMS"] });
  await audit(actorName(role), "escrow.released", "EscrowTransaction", escrowId, { net: esc.netPayoutAmount, fee: esc.platformFeeAmount });
  refresh(`/escrow/${escrowId}`, "/buyer", "/contractor", "/admin");
  return { ok: true };
}

export async function flagIssue(escrowId: string, reason: string, evidence: string) {
  if ((await getRole()) !== "BUYER_MUNICIPAL") return { ok: false, error: "Buyer role required." };
  if (!reason.trim()) return { ok: false, error: "Describe the issue." };
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { job: true } });
  if (!esc || !["PROOF_SUBMITTED", "FUNDED"].includes(esc.status)) return { ok: false, error: "This payment can't be held now." };
  const d = await prisma.dispute.create({ data: { escrowId, raisedBy: "BUYER", reason, buyerEvidence: evidence } });
  await prisma.escrowTransaction.update({ where: { id: escrowId }, data: { status: "DISPUTED" } });
  if (esc.contractorId) await prisma.contractorProfile.update({ where: { id: esc.contractorId }, data: { disputesCount: { increment: 1 } } });
  await notify({ audience: "CONTRACTOR", contractorId: esc.contractorId ?? undefined, kind: "DISPUTE_OPENED", title: "Payout on hold — your response is needed", body: `The buyer flagged: "${reason}". Add your photos and explanation within 72 hours.`, link: `/escrow/${escrowId}`, channels: ["IN_APP", "EMAIL", "SMS"] });
  await notify({ audience: "OPS_DIRECTOR", kind: "DISPUTE_OPENED", title: `Payout frozen: ${esc.job.title}`, body: "Evidence requested from both sides. It will land in your queue with a summary once both respond.", link: "/ops" });
  await audit(actorName("BUYER_MUNICIPAL"), "escrow.disputed", "Dispute", d.id, { reason });
  refresh(`/escrow/${escrowId}`, "/buyer", "/ops");
  return { ok: true };
}

export async function respondToDispute(disputeId: string, evidence: string) {
  const role = await getRole();
  if (role !== "CONTRACTOR" && role !== "BUYER_MUNICIPAL") return { ok: false, error: "Contractor or buyer role required." };
  const d = await prisma.dispute.findUnique({ where: { id: disputeId } });
  if (!d || d.status === "RESOLVED") return { ok: false, error: "Dispute not open." };
  await prisma.dispute.update({ where: { id: disputeId }, data: role === "CONTRACTOR" ? { contractorEvidence: evidence } : { buyerEvidence: evidence } });
  await audit(actorName(role), "dispute.evidence", "Dispute", disputeId);
  await runAutomations({ force: true }); // routes to Ops as soon as both sides have responded
  refresh(`/escrow/${d.escrowId}`, "/ops");
  return { ok: true };
}

export async function resolveDispute(disputeId: string, resolution: "RELEASE" | "REFUND" | "SPLIT") {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  const d = await prisma.dispute.findUnique({ where: { id: disputeId }, include: { escrow: { include: { job: true } } } });
  if (!d || d.status === "RESOLVED") return { ok: false, error: "Dispute already resolved." };
  const e = d.escrow;
  const data =
    resolution === "REFUND"
      ? { status: "REFUNDED", platformFeeAmount: 0, netPayoutAmount: 0, releaseReason: "DISPUTE_REFUND" }
      : resolution === "SPLIT"
        ? { status: "RELEASED", platformFeeAmount: Math.round(e.platformFeeAmount / 2), netPayoutAmount: Math.round(e.netPayoutAmount / 2), releaseReason: "DISPUTE_SPLIT", releasedAt: new Date() }
        : { status: "RELEASED", releaseReason: "DISPUTE_RELEASE", releasedAt: new Date() };
  await prisma.escrowTransaction.update({ where: { id: e.id }, data });
  await prisma.dispute.update({ where: { id: disputeId }, data: { status: "RESOLVED", resolution, resolvedAt: new Date() } });
  const msg = { RELEASE: "Payment released to the contractor.", REFUND: "Buyer refunded.", SPLIT: "Payment split 50/50." }[resolution];
  await notify({ audience: "CONTRACTOR", contractorId: e.contractorId ?? undefined, kind: "DISPUTE_RESOLVED", title: "Dispute resolved", body: `${e.job.title}: ${msg}`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL"] });
  await notify({ audience: "BUYER", buyerId: e.job.buyerId, kind: "DISPUTE_RESOLVED", title: "Dispute resolved", body: `${e.job.title}: ${msg}`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL"] });
  await audit(actorName(role), "dispute.resolved", "Dispute", disputeId, { resolution });
  refresh("/ops", `/escrow/${e.id}`, "/admin");
  return { ok: true };
}

export async function publishSpotlight(escrowId: string, title: string, neighborhood: string) {
  if ((await getRole()) !== "CONTRACTOR") return { ok: false, error: "Contractor role required." };
  const e = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { proofs: true, job: true } });
  if (!e || e.status !== "RELEASED" || !e.contractorId || !e.proofs[0]) return { ok: false, error: "Spotlights need a completed job with photos." };
  const s = await prisma.spotlight.create({
    data: { contractorId: e.contractorId, title: title || e.job.title, neighborhood: neighborhood || "Detroit", zipCode: e.job.zipCode, beforeImage: e.proofs[0].beforeImage, afterImage: e.proofs[0].afterImage, review: "Verified completion through Big Pivot escrow.", reviewer: "Verified buyer" },
  });
  await audit(actorName("CONTRACTOR"), "spotlight.published", "Spotlight", s.id);
  refresh("/showcase");
  return { ok: true, id: s.id };
}

// ---------------------------------------------------------------- ops (Regina) + admin (Derrick)
export async function setVerification(id: string, status: "VERIFIED" | "REJECTED") {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  if (status === "VERIFIED") {
    const c = await prisma.contractorProfile.findUnique({ where: { id } });
    if (!c || !passesGate(c)) return { ok: false, error: "Cannot approve: applicant fails the No Jack Legs gate." };
  }
  const c = await prisma.contractorProfile.update({ where: { id }, data: { verificationStatus: status } });
  await notify({ audience: "CONTRACTOR", contractorId: id, kind: status === "VERIFIED" ? "APPROVED" : "REJECTED", title: status === "VERIFIED" ? "You're verified — now live in search" : "Application needs changes", body: status === "VERIFIED" ? "You can now quote municipal and commercial scopes." : "Check the missing items in your verification checklist.", channels: ["IN_APP", "EMAIL"] });
  await audit(actorName(role), `contractor.${status.toLowerCase()}`, "ContractorProfile", id, { name: c.legalName });
  refresh("/admin", "/ops", "/contractors");
  return { ok: true };
}

export async function overrideLara(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  await prisma.contractorProfile.update({ where: { id }, data: { laraVerified: true } });
  await audit(actorName(role), "contractor.lara_manual_verify", "ContractorProfile", id);
  refresh("/admin", "/ops");
}

export async function opsMarkReference(id: string, verified: boolean) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  const r = await prisma.contractorReference.update({ where: { id }, data: { verified } });
  await audit(actorName(role), "reference.manual_" + (verified ? "verify" : "unverify"), "ContractorReference", id, { contact: r.contactName });
  refresh("/ops");
}

export async function opsResendReference(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  const r = await prisma.contractorReference.findUnique({ where: { id } });
  if (!r) return;
  await notify({ audience: "BUYER", kind: "REFERENCE_REQUEST", title: "Reminder: reference request", body: `Email to ${r.email}: please confirm past work at /verify-reference/${r.verificationToken}`, channels: ["EMAIL"] });
  await audit(actorName(role), "reference.resent", "ContractorReference", id);
  refresh("/ops");
}

export async function opsToggleCheckIn(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  const w = await prisma.workshopRegistration.findUnique({ where: { id } });
  if (!w) return;
  await prisma.workshopRegistration.update({ where: { id }, data: { checkedIn: !w.checkedIn } });
  await audit(actorName(role), "workshop.checkin", "WorkshopRegistration", id, { checkedIn: !w.checkedIn });
  refresh("/ops");
}

export async function opsIssueTrial(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  await prisma.workshopRegistration.update({ where: { id }, data: { trialCodeIssued: PRICING.promoCode } });
  await audit(actorName(role), "workshop.trial_issued", "WorkshopRegistration", id);
  refresh("/ops");
}

export async function importDigest(csv: string) {
  const role = await requireRole("SUPER_ADMIN", "OPS_DIRECTOR");
  const r = await importDigestCsv(csv, { isSample: false });
  await audit(actorName(role), "digest.imported", "", "", { rows: r.imported });
  refresh("/admin", "/bids", "/ops");
  return r;
}

export async function adminMarkComplete(id: string) {
  const role = await requireRole("SUPER_ADMIN");
  const s = await getFeeSettings();
  await prisma.escrowTransaction.update({ where: { id }, data: { status: "PROOF_SUBMITTED", inspectionWindowEndsAt: new Date(Date.now() + s.inspectionDays * 86_400_000) } });
  await audit(actorName(role), "escrow.admin_mark_complete", "EscrowTransaction", id);
  refresh("/admin");
}

export async function updateSettingDirect(key: string, value: number) {
  const role = await requireRole("SUPER_ADMIN");
  const err = validateSetting(key, value);
  if (err) return { ok: false, error: err };
  await setSetting(key, value);
  await audit(actorName(role), "setting.changed", "PlatformSetting", key, { value, label: SETTING_DEFS[key].label });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function runAutomationsNow() {
  await requireRole("SUPER_ADMIN");
  const r = await runAutomations({ force: true });
  revalidatePath("/", "layout");
  return r;
}

// Co-Pilot change requests (1-click approve)
export async function decideChangeRequest(id: string, approve: boolean) {
  const role = await requireRole("SUPER_ADMIN");
  const cr = await prisma.changeRequest.findUnique({ where: { id } });
  if (!cr || cr.status !== "PROPOSED") return { ok: false, error: "Already decided." };
  if (!approve) {
    await prisma.changeRequest.update({ where: { id }, data: { status: "REJECTED", decidedAt: new Date() } });
    await audit(actorName(role), "change.rejected", "ChangeRequest", id);
    revalidatePath("/", "layout");
    return { ok: true, message: "Rejected." };
  }
  if (cr.kind === "SETTING") {
    const p = JSON.parse(cr.payloadJson) as { key: string; value: number };
    const err = validateSetting(p.key, p.value);
    if (err) return { ok: false, error: err };
    await setSetting(p.key, p.value);
    await prisma.changeRequest.update({ where: { id }, data: { status: "APPLIED", decidedAt: new Date() } });
    await audit(actorName(role), "setting.changed", "PlatformSetting", p.key, { value: p.value, via: "copilot", changeRequestId: id });
    revalidatePath("/", "layout");
    return { ok: true, message: `Applied: ${SETTING_DEFS[p.key].label} → ${p.value}. Live across the site now.` };
  }
  const gh = await openGithubIssue(cr.title, cr.spec);
  await prisma.changeRequest.update({ where: { id }, data: { status: "ISSUE_OPENED", externalUrl: gh.url, decidedAt: new Date() } });
  await audit(actorName(role), "change.code_request_opened", "ChangeRequest", id, { url: gh.url, simulated: gh.simulated });
  revalidatePath("/", "layout");
  return { ok: true, message: gh.simulated ? "Simulated: add GITHUB_TOKEN to open real GitHub issues. Spec saved." : `Opened ${gh.url} — Claude will pick it up on GitHub.`, url: gh.url };
}

// ---------------------------------------------------------------- misc
export async function registerWorkshop(input: { name: string; email: string; companyName: string; tier: string }) {
  if (!input.name || !input.email) return { ok: false as const, error: "Name and email required." };
  const tier = ["POWER", "ELITE", "VIP"].includes(input.tier) ? input.tier : "POWER";
  const w = await prisma.workshopRegistration.create({ data: { ...input, tier, pricePaid: PRICING.workshop[tier], trialCodeIssued: PRICING.promoCode } });
  await notify({ audience: "OPS_DIRECTOR", kind: "WORKSHOP_SIGNUP", title: `Workshop signup: ${input.name} (${tier})`, body: input.companyName, link: "/ops" });
  await audit(input.name, "workshop.registered", "WorkshopRegistration", w.id, { tier });
  refresh("/admin", "/ops");
  return { ok: true as const, code: PRICING.promoCode };
}

export async function saveWidgets(dashboard: "CONTRACTOR" | "BUYER", widgets: string[]) {
  const key = `${dashboard}:dashboard`;
  await prisma.userPreference.upsert({ where: { key }, update: { valueJson: JSON.stringify(widgets) }, create: { key, valueJson: JSON.stringify(widgets) } });
  refresh(dashboard === "CONTRACTOR" ? "/contractor" : "/buyer");
}

export async function markAllRead() {
  const role = await getRole();
  const where = await notificationScope(role);
  if (where) await prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}

export async function notificationScope(role: DemoRole) {
  if (role === "SUPER_ADMIN") return { audience: { in: ["SUPER_ADMIN", "OPS_DIRECTOR"] } };
  if (role === "OPS_DIRECTOR") return { audience: "OPS_DIRECTOR" };
  if (role === "CONTRACTOR") {
    const c = await getDemoContractor();
    return c ? { audience: "CONTRACTOR", contractorId: c.id } : null;
  }
  if (role === "BUYER_MUNICIPAL") {
    const b = await getDemoBuyer();
    return b ? { audience: "BUYER", buyerId: b.id } : null;
  }
  return null;
}
