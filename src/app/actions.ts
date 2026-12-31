"use server";

import { cookies, headers } from "next/headers";
import { getStripe } from "@/lib/stripe";
import { redactSecrets } from "@/lib/secrets";
import { completeBidReady, markEscrowFunded, payoutEscrow, refundEscrow, startEscrowCheckout, startMembershipCheckout, startOrderCheckout, startPayoutSetup } from "@/lib/payments";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { gateChecks, maskEin, passesGate } from "@/lib/gate";
import type { DemoRole } from "@/lib/constants";
import { PRICING, feeBreakdown, usd } from "@/lib/fees";
import { getRole, requireRole, requireModule } from "@/lib/role";
import { canUseModule, isModuleKey, moduleOwnerAudience } from "@/lib/rollouts";
import { decideContractor, issueTrial } from "@/lib/ops";
import { reginaEnabled, setReginaEnabled } from "@/lib/access";
import { sendPulse, isPulseKind } from "@/lib/pulses";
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
import { openChangePullRequest } from "@/lib/github";

const refresh = (...paths: string[]) => paths.forEach((p) => revalidatePath(p));
// Stripe calls can fail (bad key, Connect not enabled…): show a plain message instead of crashing.
async function stripeTry<T>(fn: () => Promise<T>): Promise<{ ok: true; v: T } | { ok: false; error: string }> {
  try { return { ok: true, v: await fn() }; } catch (e) {
    const msg = redactSecrets(e instanceof Error ? e.message : String(e));
    console.error("[stripe]", msg);
    const error =
      /connection to Stripe|ECONN|ETIMEDOUT|network/i.test(msg) ? "Couldn't reach Stripe just now — please try again in a minute."
      : /signed up for Connect|Connect.*(not enabled|isn't enabled)|platform profile/i.test(msg) ? "Payouts need Stripe Connect turned on (Stripe Dashboard → Connect → Get started)."
      : /api key|authentication|Invalid API Key/i.test(msg) ? "Stripe didn't accept the key — check STRIPE_SECRET_KEY in Render."
      : `Payment service error: ${msg.slice(0, 160)}`;
    return { ok: false, error };
  }
}
async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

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
  // Same message whether Regina's access is off or the password is wrong — no hint either way
  if (!checkPassword(role, password) || (role === "OPS_DIRECTOR" && !(await reginaEnabled()))) {
    await audit("anonymous", "auth.failed_login", "role", role);
    return { error: "Incorrect password." };
  }
  const c = await cookies();
  c.set(SESSION_COOKIE, createSessionToken(role), { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 86400 });
  await audit(PRIVILEGED[role].name, "auth.login", "role", role);
  redirect("/admin");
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
  if (team.length && (!c.usesSubcontractors || !c.hasPerformanceBond)) return { ok: false, error: "Only bonded Prime GCs with the Sub-Tier COI Vault can team on bids." };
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
  quickStart?: boolean; // simple /join sign-up: references can be added later
  contactName?: string; contactEmail?: string; contactPhone?: string;
  subs: { subCompanyName: string; trade: string; glPolicyNumber: string; expiresAt: string }[];
  references: { contactName: string; companyName: string; email: string; phone: string; projectSummary: string }[];
};

// Plain-English "how to fix it" for each gate item (used in the sign-up checklist email/text).
const MISSING_HELP: Record<string, string> = {
  entity: "• An LLC or corporation (we can help you form one).",
  ein: "• Your EIN — free from irs.gov in about 10 minutes.",
  w9: "• A current W-9 (March 2024 version) — free from irs.gov.",
  bank: "• A business bank account in your company's name.",
  lara: "• Your Michigan LARA license number.",
  gl: "• $1M general liability insurance — ask your agent for an ACORD 25 certificate (we can connect you with one).",
  net45: "• A plan for 30–45 day payment terms (ask us about getting paid early).",
};

export async function submitOnboarding(input: OnboardingInput) {
  const refs = input.references.filter((r) => r.contactName && r.email);
  if (refs.length < 3 && !input.quickStart) return { ok: false as const, error: "At least 3 commercial/GC references are required." };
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
      email: input.contactEmail?.slice(0, 120) ?? "", phone: input.contactPhone?.slice(0, 30) ?? "", ownerFirstName: (input.contactName ?? "").split(" ")[0].slice(0, 40), ownerLastName: (input.contactName ?? "").split(" ").slice(1).join(" ").slice(0, 60),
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
      await prisma.referral.create({ data: { referrerContractorId: ref.contractorId, kind: "PEER_CONTRACTOR", refereeName: input.legalName, status: "PENDING", reward: "FREE_MONTH" } });
      await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_PENDING", title: "A peer signed up with your link", body: `${input.legalName} applied. You get a free month as soon as they pass verification.`, link: "/contractor/referrals", channels: ["IN_APP", "EMAIL"] });
    }
  }
  await notify({ audience: "OPS_DIRECTOR", kind: "NEW_APPLICANT", title: `New compliance packet: ${input.legalName}`, body: `${input.primaryTrade} · ${passesGate(profile) ? "all automated checks passed" : "needs review"}`, link: "/admin", channels: ["IN_APP", "EMAIL"] });
  await audit(input.legalName, "contractor.applied", "ContractorProfile", profile.id, { gatePass: passesGate(profile), promoApplied });
  // Missing items → friendly checklist by email + text, with a 1-click way to get help.
  const missing = gateChecks(profile).filter((x) => !x.pass).map((x) => ({ key: x.key, label: x.label }));
  if (missing.length) {
    await notify({ audience: "CONTRACTOR", contractorId: profile.id, kind: "MISSING_ITEMS", title: `${input.legalName}: ${missing.length} item${missing.length > 1 ? "s" : ""} left to get verified`,
      body: `Thanks for signing up! To be listed you still need: ${missing.map((m) => MISSING_HELP[m.key] ?? m.label).join(" ")} Want us to handle it? Our Bid-Ready team gets you ready: /checkout/bid-ready?c=${profile.id}`,
      link: `/checkout/bid-ready?c=${profile.id}`, channels: ["EMAIL", "SMS", "IN_APP"] });
  }
  refresh("/admin");
  return { ok: true as const, id: profile.id, missing, references: profile.references.map((r) => ({ contactName: r.contactName, companyName: r.companyName, verificationToken: r.verificationToken })), promoApplied, gatePass: passesGate(profile) };
}

export async function verifyReference(token: string, rating: number, comment: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  await prisma.contractorReference.update({ where: { id: ref.id }, data: { verified: true, rating, comment } });
  await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERENCE_VERIFIED", title: "Reference verified ✓", body: `${ref.contactName} (${ref.companyName}) confirmed your work — your Trust Score went up.`, channels: ["IN_APP", "EMAIL"] });
  await audit(ref.contactName, "reference.verified", "ContractorReference", ref.id, { rating });
  refresh(`/contractors/${ref.contractorId}`);
  return { ok: true };
}

export async function claimBuyerAccount(token: string, orgName: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  const firstClaim = !ref.claimedBuyer;
  await prisma.user.upsert({ where: { email: ref.email }, update: {}, create: { email: ref.email, name: ref.contactName, role: "BUYER_COMMERCIAL", orgName: orgName || ref.companyName, escrowCredit: 100 } });
  if (firstClaim) {
    await prisma.contractorReference.update({ where: { id: ref.id }, data: { claimedBuyer: true } });
    await prisma.referral.create({ data: { referrerContractorId: ref.contractorId, kind: "BUYER", refereeName: orgName || ref.companyName, status: "VERIFIED", reward: "BUYER_CREDIT_100", rewardAmount: 100 } });
    await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_BUYER", title: `${ref.companyName} became a buyer`, body: "Your reference opened a free buyer account (with a $100 First-Scope Escrow Credit). They can now hire you directly through escrow.", link: "/contractor/referrals", channels: ["IN_APP", "EMAIL"] });
  }
  await audit(ref.contactName, "reference.claimed_buyer", "ContractorReference", ref.id, { orgName });
  refresh("/admin");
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
  if ((await getRole()) !== "BUYER_MUNICIPAL") return { ok: false, error: "Switch to the property owner / buyer view." };
  const bid = await prisma.bidSubmission.findUnique({ where: { id: bidId }, include: { job: true, team: true, contractor: { include: { references: { where: { verified: true } } } } } });
  if (!bid) return { ok: false, error: "Quote not found." };
  const s = await getFeeSettings();
  const t = tierFor({ ...bid.contractor, verifiedReferences: bid.contractor.references.length });
  const fb = feeBreakdown(bid.amount, depositPct, s, t.tier);
  const splits = bid.team.map((m) => ({ contractorId: m.contractorId, percent: m.splitPercent, amount: Math.round((fb.net * m.splitPercent) / 100) }));
  const buyer = await prisma.user.findUnique({ where: { id: bid.job.buyerId } });
  const credit = Math.min(buyer?.escrowCredit ?? 0, fb.deposit);
  const stripeOn = !!getStripe();
  const esc = await prisma.escrowTransaction.create({
    data: { jobId: bid.jobId, contractorId: bid.contractorId, totalAmount: bid.amount, depositAmount: fb.deposit, platformFeePercent: fb.pct, platformFeeAmount: Math.max(0, fb.fee - credit), netPayoutAmount: fb.net, status: stripeOn ? "AWAITING_PAYMENT" : "NEW", splitsJson: JSON.stringify(splits), creditApplied: credit, amountCharged: Math.max(0, fb.deposit - credit) },
  });
  if (stripeOn) {
    const r = await stripeTry(async () => startEscrowCheckout(esc.id, await siteOrigin()));
    if (!r.ok) { await prisma.escrowTransaction.delete({ where: { id: esc.id } }); return { ok: false, error: r.error }; }
    return { ok: true, escrowId: esc.id, checkoutUrl: r.v ?? undefined };
  }
  await markEscrowFunded(esc.id, actorName("BUYER_MUNICIPAL"));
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

export async function approveRelease(escrowId: string, rating?: number, review?: string) {
  const role = await getRole();
  const override = role !== "BUYER_MUNICIPAL";
  if (override && !(await canUseModule(role, "escrow"))) return { ok: false, error: "Buyer role required." };
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId }, include: { job: true, proofs: true } });
  if (!esc || !["PROOF_SUBMITTED", "FUNDED"].includes(esc.status)) return { ok: false, error: "Nothing to release." };
  const stars = rating && rating >= 1 && rating <= 5 ? Math.round(rating) : undefined;
  await prisma.escrowTransaction.update({ where: { id: escrowId }, data: { status: "RELEASED", releasedAt: new Date(), releaseReason: override ? "ADMIN_OVERRIDE" : "BUYER_APPROVED", buyerRating: stars, buyerReview: review?.slice(0, 500) || null } });
  // "Completed in Detroit": 4+ star jobs with photos become a shareable spotlight automatically
  if (stars && stars >= 4 && esc.contractorId && esc.proofs[0] && !(await prisma.spotlight.findUnique({ where: { jobId: esc.jobId } }))) {
    await prisma.spotlight.create({ data: { jobId: esc.jobId, contractorId: esc.contractorId, title: esc.job.title, neighborhood: "Detroit", zipCode: esc.job.zipCode, beforeImage: esc.proofs[0].beforeImage, afterImage: esc.proofs[0].afterImage, rating: stars, review: review || "Verified completion through Big Pivot escrow.", reviewer: esc.job.title.includes("DHC") ? "Detroit Housing Commission" : "Verified buyer" } });
    await notify({ audience: "CONTRACTOR", contractorId: esc.contractorId, kind: "SPOTLIGHT", title: `${stars}★ review — your spotlight is live`, body: "Share your Detroit Project Spotlight on LinkedIn, Facebook or Instagram.", link: `/showcase/${esc.jobId}`, channels: ["IN_APP", "EMAIL"] });
  }
  await prisma.jobPosting.update({ where: { id: esc.jobId }, data: { status: "COMPLETED" } });
  if (esc.contractorId) await prisma.contractorProfile.update({ where: { id: esc.contractorId }, data: { completedJobs: { increment: 1 } } });
  await payoutEscrow(escrowId);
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
  await notify({ audience: await moduleOwnerAudience("disputes"), kind: "DISPUTE_OPENED", title: `Payout frozen: ${esc.job.title}`, body: "Evidence requested from both sides. It will land in your queue with a summary once both respond.", link: "/admin" });
  await audit(actorName("BUYER_MUNICIPAL"), "escrow.disputed", "Dispute", d.id, { reason });
  refresh(`/escrow/${escrowId}`, "/buyer");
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
  refresh(`/escrow/${d.escrowId}`);
  return { ok: true };
}

export async function resolveDispute(disputeId: string, resolution: "RELEASE" | "REFUND" | "SPLIT") {
  const role = await requireModule("disputes");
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
  if (resolution === "REFUND") await refundEscrow(e.id);
  else if (resolution === "SPLIT") { await refundEscrow(e.id, 0.5); await payoutEscrow(e.id, 0.5); }
  else await payoutEscrow(e.id);
  const msg = { RELEASE: "Payment released to the contractor.", REFUND: "Buyer refunded.", SPLIT: "Payment split 50/50." }[resolution];
  await notify({ audience: "CONTRACTOR", contractorId: e.contractorId ?? undefined, kind: "DISPUTE_RESOLVED", title: "Dispute resolved", body: `${e.job.title}: ${msg}`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL"] });
  await notify({ audience: "BUYER", buyerId: e.job.buyerId, kind: "DISPUTE_RESOLVED", title: "Dispute resolved", body: `${e.job.title}: ${msg}`, link: `/escrow/${e.id}`, channels: ["IN_APP", "EMAIL"] });
  await audit(actorName(role), "dispute.resolved", "Dispute", disputeId, { resolution });
  refresh(`/escrow/${e.id}`, "/admin");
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
  const r = await decideContractor(id, status, actorName(role));
  refresh("/admin", "/contractors");
  return r;
}

export async function overrideLara(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  await prisma.contractorProfile.update({ where: { id }, data: { laraVerified: true } });
  await audit(actorName(role), "contractor.lara_manual_verify", "ContractorProfile", id);
  refresh("/admin");
}

export async function opsMarkReference(id: string, verified: boolean) {
  const role = await requireModule("references");
  const r = await prisma.contractorReference.update({ where: { id }, data: { verified } });
  await audit(actorName(role), "reference.manual_" + (verified ? "verify" : "unverify"), "ContractorReference", id, { contact: r.contactName });
  refresh("/admin");
}

export async function opsResendReference(id: string) {
  const role = await requireModule("references");
  const r = await prisma.contractorReference.findUnique({ where: { id } });
  if (!r) return;
  await notify({ audience: "BUYER", kind: "REFERENCE_REQUEST", title: "Reminder: reference request", body: `Email to ${r.email}: please confirm past work at /verify-reference/${r.verificationToken}`, channels: ["EMAIL"] });
  await audit(actorName(role), "reference.resent", "ContractorReference", id);
  refresh("/admin");
}

export async function opsToggleCheckIn(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  const w = await prisma.workshopRegistration.findUnique({ where: { id } });
  if (!w) return;
  await prisma.workshopRegistration.update({ where: { id }, data: { checkedIn: !w.checkedIn } });
  await audit(actorName(role), "workshop.checkin", "WorkshopRegistration", id, { checkedIn: !w.checkedIn });
  refresh("/admin");
}

export async function opsIssueTrial(id: string) {
  const role = await requireRole("OPS_DIRECTOR", "SUPER_ADMIN");
  await issueTrial({ registrationId: id }, actorName(role));
  refresh("/admin");
}

export async function importDigest(csv: string) {
  const role = await requireRole("SUPER_ADMIN", "OPS_DIRECTOR");
  const r = await importDigestCsv(csv, { isSample: false });
  await audit(actorName(role), "digest.imported", "", "", { rows: r.imported });
  refresh("/admin", "/bids");
  return r;
}

export async function adminMarkComplete(id: string) {
  const role = await requireModule("escrow");
  const s = await getFeeSettings();
  await prisma.escrowTransaction.update({ where: { id }, data: { status: "PROOF_SUBMITTED", inspectionWindowEndsAt: new Date(Date.now() + s.inspectionDays * 86_400_000) } });
  await audit(actorName(role), "escrow.admin_mark_complete", "EscrowTransaction", id);
  refresh("/admin");
}

export async function updateSettingDirect(key: string, value: number) {
  const role = await requireModule("pricing");
  const err = validateSetting(key, value);
  if (err) return { ok: false, error: err };
  await setSetting(key, value);
  await audit(actorName(role), "setting.changed", "PlatformSetting", key, { value, label: SETTING_DEFS[key].label });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function runAutomationsNow() {
  await requireModule("watchdog");
  const r = await runAutomations({ force: true });
  revalidatePath("/", "layout");
  return r;
}

// Co-Pilot confirmation cards (1-click approve) — settings, database actions and code handoffs
export async function decideChangeRequest(id: string, approve: boolean): Promise<{ ok: boolean; message?: string; error?: string; url?: string }> {
  const role = await requireModule("copilot");
  const who = actorName(role);
  const cr = await prisma.changeRequest.findUnique({ where: { id } });
  if (!cr || cr.status !== "PROPOSED") return { ok: false, error: "Already decided." };
  if (role !== "SUPER_ADMIN" && cr.createdBy !== "Regina") return { ok: false, error: "Not available." };
  if (!approve) {
    await prisma.changeRequest.update({ where: { id }, data: { status: "REJECTED", decidedAt: new Date() } });
    await audit(who, "change.rejected", "ChangeRequest", id);
    revalidatePath("/", "layout");
    return { ok: true, message: "Rejected — nothing changed." };
  }
  const done = async (status: string, message: string, url?: string) => {
    await prisma.changeRequest.update({ where: { id }, data: { status, decidedAt: new Date(), externalUrl: url ?? null } });
    revalidatePath("/", "layout");
    return { ok: true, message, url };
  };
  if (cr.kind === "SETTING") {
    if (!(await canUseModule(role, "pricing"))) return { ok: false, error: "Not available." };
    const p = JSON.parse(cr.payloadJson) as { key: string; value: number };
    const err = validateSetting(p.key, p.value);
    if (err) return { ok: false, error: err };
    await setSetting(p.key, p.value);
    await audit(who, "setting.changed", "PlatformSetting", p.key, { value: p.value, via: "copilot", changeRequestId: id });
    return done("APPLIED", `Applied: ${SETTING_DEFS[p.key].label} → ${p.value}. Live across the site now.`);
  }
  if (cr.kind === "ACTION") {
    const p = JSON.parse(cr.payloadJson) as { action: string; args: Record<string, string> };
    if (p.action === "approve_contractor" || p.action === "reject_contractor") {
      const r = await decideContractor(p.args.contractorId, p.action === "approve_contractor" ? "VERIFIED" : "REJECTED", `${who} via Co-Pilot`);
      if (!r.ok) return r;
      return done("APPLIED", `${r.name} ${p.action === "approve_contractor" ? "approved and published" : "sent back"}.`);
    }
    if (p.action === "import_digest") {
      const r = await importDigestCsv(p.args.csv, { isSample: false });
      await audit(`${who} via Co-Pilot`, "digest.imported", "", "", { rows: r.imported });
      return done("APPLIED", `Imported ${r.imported} bid digest row(s).${r.errors.length ? ` Skipped: ${r.errors.join("; ")}` : ""}`);
    }
    if (p.action === "issue_trial") {
      const r = await issueTrial({ registrationId: p.args.registrationId, contractorId: p.args.contractorId }, `${who} via Co-Pilot`);
      if (!r.ok) return r;
      return done("APPLIED", `BIGPIVOT60 60-day trial issued to ${r.name}.`);
    }
    if (p.action === "send_pulse" && isPulseKind(p.args.kind)) {
      const r = await sendPulse(p.args.kind, "MANUAL", `${who} via Co-Pilot`);
      return done("APPLIED", `Energy pulse sent to ${r.recipients} recipient(s).`);
    }
    return { ok: false, error: "Unknown action." };
  }
  // CODE → GitHub pull request (live) or simulated PR preview
  const pr = await openChangePullRequest(cr.id, cr.title, cr.spec);
  await audit(who, "change.pr_opened", "ChangeRequest", id, { url: pr.url, simulated: pr.simulated, branch: pr.branch });
  return done(pr.simulated ? "PR_PREVIEW" : "PR_OPENED", pr.simulated ? `Simulated PR preview ready (branch ${pr.branch}). Add GITHUB_TOKEN to open it for real.` : `Opened ${pr.url} — Claude is implementing it on that branch.`, pr.url || undefined);
}

// Derrick's switch for Regina's admin login (off until he's ready to tell her)
export async function setReginaAccess(enabled: boolean) {
  await requireRole("SUPER_ADMIN");
  await setReginaEnabled(enabled);
  await audit("Derrick", enabled ? "access.regina_enabled" : "access.regina_disabled", "FeatureRollout", "reginaAccess");
  revalidatePath("/", "layout");
  return { ok: true };
}

// Derrick's Feature Rollout Switches
export async function setRollout(key: string, enabled: boolean) {
  await requireRole("SUPER_ADMIN");
  if (!isModuleKey(key)) return { ok: false, error: "Unknown module." };
  await prisma.featureRollout.upsert({ where: { key }, update: { enabled }, create: { key, enabled } });
  await audit("Derrick", enabled ? "rollout.published" : "rollout.hidden", "FeatureRollout", key);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function sendPulseNow(kind: string) {
  const role = await requireModule("pulses");
  if (!isPulseKind(kind)) return { ok: false, error: "Unknown pulse." };
  const r = await sendPulse(kind, "MANUAL", actorName(role));
  revalidatePath("/", "layout");
  return { ok: true, recipients: r.recipients, sample: r.sample };
}

// ---------------------------------------------------------------- misc
export async function registerWorkshop(input: { name: string; email: string; companyName: string; tier: string }) {
  if (!input.name || !input.email) return { ok: false as const, error: "Name and email required." };
  const tier = ["POWER", "ELITE", "VIP"].includes(input.tier) ? input.tier : "POWER";
  const w = await prisma.workshopRegistration.create({ data: { ...input, tier, pricePaid: PRICING.workshop[tier], trialCodeIssued: PRICING.promoCode } });
  await notify({ audience: "OPS_DIRECTOR", kind: "WORKSHOP_SIGNUP", title: `Workshop signup: ${input.name} (${tier})`, body: input.companyName, link: "/admin" });
  await audit(input.name, "workshop.registered", "WorkshopRegistration", w.id, { tier });
  refresh("/admin");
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

// ---------------------------------------------------------------- QR workshop check-in (public, mobile)
export async function workshopCheckin(input: { email: string; name?: string; company?: string }) {
  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false as const, error: "Enter a valid email." };
  let reg = await prisma.workshopRegistration.findFirst({ where: { email } });
  let walkIn = false;
  if (!reg) {
    if (!input.name?.trim()) return { ok: false as const, needsDetails: true, error: "We couldn't find that email — add your name to register as a walk-in." };
    reg = await prisma.workshopRegistration.create({ data: { name: input.name.trim(), email, companyName: input.company?.trim() || "", tier: "WALK_IN", pricePaid: 0 } });
    walkIn = true;
  }
  const first = !reg.checkedIn;
  await prisma.workshopRegistration.update({ where: { id: reg.id }, data: { checkedIn: true } });
  if (!reg.trialCodeIssued) await issueTrial({ registrationId: reg.id }, "QR check-in");
  if (first) await notify({ audience: "OPS_DIRECTOR", kind: "WORKSHOP_CHECKIN", title: `${walkIn ? "Walk-in" : "Checked in"}: ${reg.name}`, body: `${reg.companyName || "—"} · BIGPIVOT60 trial issued automatically.`, link: "/admin" });
  await audit(reg.name, "workshop.qr_checkin", "WorkshopRegistration", reg.id, { walkIn });
  revalidatePath("/admin");
  return { ok: true as const, name: reg.name, code: PRICING.promoCode, walkIn };
}

// ---------------------------------------------------------------- 1-click Concierge Bid-Ready checkout (demo payment)
export async function purchaseBidReady(contractorId: string, kind: "ORGANIZED" | "DISORGANIZED") {
  const c = await prisma.contractorProfile.findUnique({ where: { id: contractorId } });
  if (!c) return { ok: false, error: "Contractor not found." };
  const since = new Date(Date.now() - 86_400_000);
  if (await prisma.revenueOrder.findFirst({ where: { contractorId, kind: { startsWith: "CONCIERGE" }, createdAt: { gte: since } } })) return { ok: false, error: "You already started Bid-Ready today — we'll be in touch." };
  const amount = kind === "ORGANIZED" ? PRICING.conciergeOrganized : PRICING.conciergeDisorganized;
  const order = await prisma.revenueOrder.create({ data: { kind: `CONCIERGE_${kind}`, amount, contractorId, description: `Bid-Ready intake — ${c.legalName}`, status: "PENDING" } });
  const r = await stripeTry(async () => startOrderCheckout(order.id, await siteOrigin(), `/checkout/bid-ready?c=${contractorId}&paid=1`));
  if (!r.ok) { await prisma.revenueOrder.delete({ where: { id: order.id } }); return { ok: false, error: r.error }; }
  if (r.v) return { ok: true, amount, checkoutUrl: r.v };
  await completeBidReady(order.id);
  return { ok: true, amount };
}

// ---------------------------------------------------------------- admin page comments
async function adminName() {
  const role = await getRole();
  if (role !== "SUPER_ADMIN" && role !== "OPS_DIRECTOR") throw new Error("Not available.");
  return { role, name: role === "SUPER_ADMIN" ? "Derrick" : "Regina" };
}

export async function listComments() {
  await adminName();
  return prisma.feedback.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
}

export async function addComment(input: { pagePath: string; pageTitle: string; body: string }) {
  const { name } = await adminName();
  const body = input.body.trim().slice(0, 2000);
  if (!body) return { ok: false, error: "Write a comment first." };
  const c = await prisma.feedback.create({ data: { author: name, pagePath: input.pagePath.slice(0, 300) || "/", pageTitle: input.pageTitle.slice(0, 200), body } });
  if (name === "Regina") await notify({ audience: "SUPER_ADMIN", kind: "PAGE_COMMENT", title: `Regina commented on ${c.pagePath}`, body: body.slice(0, 200), link: c.pagePath });
  await audit(name, "comment.added", "Feedback", c.id, { page: c.pagePath });
  return { ok: true };
}

export async function setCommentStatus(id: string, status: "OPEN" | "PLANNED" | "DONE" | "DISMISSED") {
  const { name } = await adminName();
  await prisma.feedback.update({ where: { id }, data: { status } });
  await audit(name, "comment.status", "Feedback", id, { status });
  return { ok: true };
}

export async function commentToChangeRequest(id: string) {
  await requireRole("SUPER_ADMIN");
  const c = await prisma.feedback.findUnique({ where: { id } });
  if (!c) return { ok: false, error: "Comment not found." };
  const cr = await prisma.changeRequest.create({
    data: {
      kind: "CODE", createdBy: "Derrick", title: c.body.slice(0, 80),
      spec: `## Request (from a page comment by ${c.author})\n${c.body}\n\n## Page\n${c.pagePath}${c.pageTitle ? ` — ${c.pageTitle}` : ""}\n\n## Acceptance criteria\n- Matches the white / municipal blue / gold design system\n- Works on mobile and desktop\n- \`npm run build\` passes`,
    },
  });
  await prisma.feedback.update({ where: { id }, data: { status: "PLANNED", changeRequestId: cr.id } });
  await audit("Derrick", "comment.to_change_request", "ChangeRequest", cr.id, { commentId: id });
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- look & feel
export async function setSiteDefaultLook(scheme: string, format: string) {
  await requireRole("SUPER_ADMIN");
  const { isScheme, isFormat } = await import("@/lib/looks");
  if (!isScheme(scheme) || !isFormat(format)) return { ok: false, error: "Unknown look." };
  const { setStatus } = await import("@/lib/status");
  await setStatus("site.look", { scheme, format });
  await audit("Derrick", "look.default_set", "SystemStatus", "site.look", { scheme, format });
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- site feature switches + visitor feedback
export async function setSiteFeature(feature: string, enabled: boolean) {
  await requireRole("SUPER_ADMIN");
  const { isSiteFeature, setSiteFeatureFlag } = await import("@/lib/sitefeatures");
  if (!isSiteFeature(feature)) return { ok: false, error: "Unknown feature." };
  await setSiteFeatureFlag(feature, enabled);
  await audit("Derrick", enabled ? "site_feature.on" : "site_feature.off", "FeatureRollout", feature);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function submitVisitorFeedback(input: { pagePath: string; found: string; ease?: number; useful?: number; lookingFor?: string; comment?: string }) {
  const { getSiteFeatures } = await import("@/lib/sitefeatures");
  if (!(await getSiteFeatures()).feedback && (await getRole()) !== "SUPER_ADMIN") return { ok: false };
  if (!["YES", "PARTIAL", "NO"].includes(input.found)) return { ok: false };
  const score = (n?: number) => (typeof n === "number" && n >= 1 && n <= 5 ? Math.round(n) : null);
  await prisma.visitorFeedback.create({
    data: {
      pagePath: (input.pagePath || "/").slice(0, 200), found: input.found, ease: score(input.ease), useful: score(input.useful),
      lookingFor: (input.lookingFor ?? "").slice(0, 100), comment: (input.comment ?? "").slice(0, 1000),
    },
  });
  return { ok: true };
}

// ---------------------------------------------------------------- Stripe: membership & contractor payouts
export async function startMembership() {
  if ((await getRole()) !== "CONTRACTOR") return { ok: false as const, error: "Contractor role required." };
  const c = await getDemoContractor();
  if (!c) return { ok: false as const, error: "Contractor not found." };
  const r = await stripeTry(async () => startMembershipCheckout(c.id, await siteOrigin()));
  if (!r.ok) return { ok: false as const, error: r.error };
  if (r.v) return { ok: true as const, url: r.v };
  await prisma.contractorProfile.update({ where: { id: c.id }, data: { subscriptionStatus: "ACTIVE" } });
  await audit(c.legalName, "membership.started", "ContractorProfile", c.id, { demo: true });
  refresh("/contractor");
  return { ok: true as const, demo: true };
}

export async function startPayouts() {
  if ((await getRole()) !== "CONTRACTOR") return { ok: false as const, error: "Contractor role required." };
  const c = await getDemoContractor();
  if (!c) return { ok: false as const, error: "Contractor not found." };
  const r = await stripeTry(async () => startPayoutSetup(c.id, await siteOrigin()));
  if (!r.ok) return { ok: false as const, error: r.error };
  if (!r.v) return { ok: false as const, error: "Payouts turn on once Stripe is connected." };
  return { ok: true as const, url: r.v };
}

export async function resumeEscrowCheckout(escrowId: string) {
  if ((await getRole()) !== "BUYER_MUNICIPAL") return { ok: false as const, error: "Buyer role required." };
  const esc = await prisma.escrowTransaction.findUnique({ where: { id: escrowId } });
  if (!esc || (esc.status !== "AWAITING_PAYMENT" && esc.status !== "NEW")) return { ok: false as const, error: "This payment is already complete." };
  if (!getStripe()) { await markEscrowFunded(esc.id, actorName("BUYER_MUNICIPAL")); return { ok: true as const }; }
  const r = await stripeTry(async () => startEscrowCheckout(esc.id, await siteOrigin()));
  if (!r.ok) return { ok: false as const, error: r.error };
  return r.v ? { ok: true as const, url: r.v } : { ok: false as const, error: "Couldn't start checkout." };
}

// Guided tour: remember the contractor the visitor just registered and open the next step.
export async function tourStep(step: "file" | "dashboard", contractorId?: string) {
  const c = await cookies();
  const opts = { path: "/", sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 14 };
  if (contractorId) c.set("bp_tour_c", contractorId, opts);
  if (step === "dashboard") c.set("bp_role", "CONTRACTOR", opts);
  revalidatePath("/", "layout");
}

export async function endTour() {
  const c = await cookies();
  c.delete("bp_tour");
  c.delete("bp_tour_c");
  revalidatePath("/", "layout");
}
