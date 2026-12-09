"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { maskEin, passesGate } from "@/lib/gate";
import type { DemoRole } from "@/lib/constants";
import { PRICING, platformFeePercent, INSPECTION_HOLD_DAYS } from "@/lib/fees";
import { getRole } from "@/lib/role";

export async function setRole(role: DemoRole) {
  const c = await cookies();
  c.set("bp_role", role, { path: "/", httpOnly: false, sameSite: "lax" });
  revalidatePath("/", "layout");
}

// Demo identity for the "Verified Contractor" role
export async function getDemoContractorId() {
  const p = await prisma.contractorProfile.findFirst({
    where: { legalName: "Corktown Builders Group LLC" },
    select: { id: true },
  });
  return p?.id ?? null;
}

export async function submitQuote(input: { jobId: string; amount: number; timelineEstimate: string; notes: string }) {
  const role = await getRole();
  if (role !== "CONTRACTOR") return { ok: false, error: "Switch to the Verified Contractor role to submit a quote." };
  const contractorId = await getDemoContractorId();
  if (!contractorId) return { ok: false, error: "Demo contractor not found." };
  const c = await prisma.contractorProfile.findUnique({ where: { id: contractorId } });
  if (!c || c.verificationStatus !== "VERIFIED" || !passesGate(c)) {
    return { ok: false, error: "No Jack Legs gate: only verified contractors may bid." };
  }
  if (!input.amount || input.amount <= 0) return { ok: false, error: "Enter a valid amount." };
  await prisma.bidSubmission.create({
    data: { jobId: input.jobId, contractorId, amount: Math.round(input.amount), timelineEstimate: input.timelineEstimate || "TBD", notes: input.notes },
  });
  revalidatePath("/bids");
  revalidatePath("/admin");
  return { ok: true };
}

export type OnboardingInput = {
  legalName: string; dbaName: string; entityType: string; primaryTrade: string; ein: string; w9Rev2024: boolean;
  bankAccountName: string; laraLicenseNumber: string; glCoverageAmount: number; glExpiresAt: string;
  additionalInsured: string; net45Capacity: boolean; usesSubcontractors: boolean; hasPerformanceBond: boolean;
  davisBaconReady: boolean; hudCapitalFundReady: boolean; badges: string[]; zipCode: string; bio: string;
  promoCode: string;
  subs: { subCompanyName: string; trade: string; glPolicyNumber: string; expiresAt: string }[];
  references: { contactName: string; companyName: string; email: string; phone: string; projectSummary: string }[];
};

export async function submitOnboarding(input: OnboardingInput) {
  const refs = input.references.filter((r) => r.contactName && r.email);
  if (refs.length < 3) return { ok: false as const, error: "At least 3 commercial/GC references are required." };
  if (!input.legalName) return { ok: false as const, error: "Legal name is required." };
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bankNameMatch =
    !!input.bankAccountName &&
    (norm(input.bankAccountName) === norm(input.legalName) || (!!input.dbaName && norm(input.bankAccountName) === norm(input.dbaName)));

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
      subCOIs: input.usesSubcontractors
        ? { create: input.subs.filter((s) => s.subCompanyName).map((s) => {
            const exp = new Date(s.expiresAt || Date.now());
            const daysLeft = (exp.getTime() - Date.now()) / 86_400_000;
            return { ...s, expiresAt: exp, status: daysLeft < 0 ? "EXPIRED" : daysLeft < 30 ? "EXPIRING" : "ACTIVE" };
          }) }
        : undefined,
      references: { create: refs.map((r) => ({ ...r, verificationToken: randomBytes(12).toString("hex") })) },
    },
    include: { references: { select: { contactName: true, companyName: true, verificationToken: true } } },
  });
  revalidatePath("/admin");
  const promoApplied = input.promoCode.trim().toUpperCase() === PRICING.promoCode;
  return { ok: true as const, id: profile.id, references: profile.references, promoApplied, gatePass: passesGate(profile) };
}

export async function verifyReference(token: string, rating: number, comment: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  await prisma.contractorReference.update({ where: { id: ref.id }, data: { verified: true, rating, comment } });
  revalidatePath(`/contractors/${ref.contractorId}`);
  return { ok: true };
}

export async function claimBuyerAccount(token: string, orgName: string) {
  const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: token } });
  if (!ref) return { ok: false };
  await prisma.contractorReference.update({ where: { id: ref.id }, data: { claimedBuyer: true } });
  await prisma.user.upsert({
    where: { email: ref.email },
    update: {},
    create: { email: ref.email, name: ref.contactName, role: "BUYER_COMMERCIAL", orgName: orgName || ref.companyName },
  });
  revalidatePath("/admin");
  return { ok: true };
}

export type JobInput = {
  title: string; description: string; tradeCategory: string; zipCode: string; budgetMin: number; budgetMax: number;
  timeline: string; requiresBond: boolean; requiresPrevailingWage: boolean; preferredBadges: string[];
};

export async function createJob(input: JobInput) {
  if (!input.title || !input.tradeCategory) return { ok: false as const, error: "Title and trade are required." };
  const role = await getRole();
  const buyer = await prisma.user.findFirst({
    where: { role: role === "BUYER_MUNICIPAL" ? "BUYER_MUNICIPAL" : { in: ["BUYER_MUNICIPAL", "BUYER_COMMERCIAL"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!buyer) return { ok: false as const, error: "No buyer account." };
  const job = await prisma.jobPosting.create({
    data: {
      buyerId: buyer.id, title: input.title, description: input.description, tradeCategory: input.tradeCategory, zipCode: input.zipCode,
      budgetMin: input.budgetMin, budgetMax: input.budgetMax, timeline: input.timeline, requiresBond: input.requiresBond,
      requiresPrevailingWage: input.requiresPrevailingWage, preferredBadgesJson: JSON.stringify(input.preferredBadges),
    },
  });
  revalidatePath("/bids");
  return { ok: true as const, id: job.id };
}

export async function fundEscrow(input: { jobId?: string; total: number; depositPct: number }) {
  const pct = platformFeePercent(input.total);
  const fee = Math.round((input.total * pct) / 100);
  let jobId = input.jobId;
  if (!jobId) {
    const j = await prisma.jobPosting.findFirst({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" } });
    jobId = j?.id;
  }
  if (!jobId) return { ok: false };
  const tx = await prisma.escrowTransaction.create({
    data: {
      jobId, totalAmount: input.total, depositAmount: Math.round((input.total * input.depositPct) / 100),
      platformFeePercent: pct, platformFeeAmount: fee, netPayoutAmount: input.total - fee, status: "FUNDED",
    },
  });
  revalidatePath("/admin");
  return { ok: true, id: tx.id };
}

export async function markEscrowComplete(id: string) {
  await prisma.escrowTransaction.update({
    where: { id },
    data: { status: "IN_INSPECTION", inspectionWindowEndsAt: new Date(Date.now() + INSPECTION_HOLD_DAYS * 86_400_000) },
  });
  revalidatePath("/admin");
}

export async function releaseEscrow(id: string) {
  await prisma.escrowTransaction.update({ where: { id }, data: { status: "RELEASED" } });
  revalidatePath("/admin");
}

async function requireAdmin() {
  if ((await getRole()) !== "ADMIN") throw new Error("Admin role required");
}

export async function setVerification(id: string, status: "VERIFIED" | "REJECTED") {
  await requireAdmin();
  if (status === "VERIFIED") {
    const c = await prisma.contractorProfile.findUnique({ where: { id } });
    if (!c || !passesGate(c)) return { ok: false, error: "Cannot approve: applicant fails the No Jack Legs gate." };
  }
  await prisma.contractorProfile.update({ where: { id }, data: { verificationStatus: status } });
  revalidatePath("/admin");
  revalidatePath("/contractors");
  return { ok: true };
}

export async function overrideLara(id: string) {
  await requireAdmin();
  await prisma.contractorProfile.update({ where: { id }, data: { laraVerified: true } });
  revalidatePath("/admin");
}

export async function importDigest(csv: string) {
  await requireAdmin();
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let imported = 0;
  const errors: string[] = [];
  for (const line of lines) {
    if (/^negotiation/i.test(line)) continue; // header
    const [negotiationId, title, solicitationType, tradeCategory, openDate, closeDate, department] = line.split(",").map((s) => s?.trim());
    if (!negotiationId || !title || !closeDate) { errors.push(`Skipped: ${line.slice(0, 40)}`); continue; }
    const open = new Date(openDate), close = new Date(closeDate);
    if (isNaN(open.getTime()) || isNaN(close.getTime())) { errors.push(`Bad date: ${negotiationId}`); continue; }
    await prisma.municipalBidDigest.upsert({
      where: { negotiationId },
      update: { title, solicitationType: solicitationType || "RFQ", tradeCategory: tradeCategory || "Commercial Alteration", openDate: open, closeDate: close, department: department || "" },
      create: { negotiationId, title, solicitationType: solicitationType || "RFQ", tradeCategory: tradeCategory || "Commercial Alteration", openDate: open, closeDate: close, department: department || "", sourcePortal: negotiationId.startsWith("DHC") ? "dhcmi.org/procurement" : "detroitmi.gov/supplier" },
    });
    imported++;
  }
  revalidatePath("/admin");
  revalidatePath("/bids");
  return { imported, errors };
}

export async function registerWorkshop(input: { name: string; email: string; companyName: string; tier: string }) {
  if (!input.name || !input.email) return { ok: false as const, error: "Name and email required." };
  const tier = ["POWER", "ELITE", "VIP"].includes(input.tier) ? input.tier : "POWER";
  await prisma.workshopRegistration.create({
    data: { ...input, tier, pricePaid: PRICING.workshop[tier], trialCodeIssued: PRICING.promoCode },
  });
  revalidatePath("/admin");
  return { ok: true as const, code: PRICING.promoCode };
}
