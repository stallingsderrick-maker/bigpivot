// Core operations shared by admin buttons and Co-Pilot 1-click confirmation cards.
import { prisma } from "./prisma";
import { passesGate } from "./gate";
import { notify } from "./notify";
import { audit } from "./audit";
import { PRICING } from "./fees";

export async function decideContractor(id: string, status: "VERIFIED" | "REJECTED", actor: string) {
  const c = await prisma.contractorProfile.findUnique({ where: { id } });
  if (!c) return { ok: false, error: "Contractor not found." };
  if (status === "VERIFIED" && !passesGate(c)) return { ok: false, error: "Cannot approve: applicant fails the No Jack Legs gate." };
  await prisma.contractorProfile.update({ where: { id }, data: { verificationStatus: status } });
  await notify({ audience: "CONTRACTOR", contractorId: id, kind: status === "VERIFIED" ? "APPROVED" : "REJECTED", title: status === "VERIFIED" ? "You're verified — now live in search" : "Application needs changes", body: status === "VERIFIED" ? "You can now quote municipal and commercial scopes." : "Check the missing items in your verification checklist.", channels: ["IN_APP", "EMAIL"] });
  // Peer referral reward: 1 free month to the referring contractor once the peer is verified
  if (status === "VERIFIED" && c.referredByToken) {
    const ref = await prisma.contractorReference.findUnique({ where: { verificationToken: c.referredByToken } });
    if (ref) {
      const existing = await prisma.referral.findFirst({ where: { referrerContractorId: ref.contractorId, kind: "PEER_CONTRACTOR", refereeName: c.legalName } });
      if (existing) await prisma.referral.update({ where: { id: existing.id }, data: { status: "VERIFIED" } });
      else await prisma.referral.create({ data: { referrerContractorId: ref.contractorId, kind: "PEER_CONTRACTOR", refereeName: c.legalName, status: "VERIFIED", reward: "FREE_MONTH" } });
      await prisma.contractorProfile.update({ where: { id: ref.contractorId }, data: { referralCredits: { increment: 1 } } });
      const peers = await prisma.referral.count({ where: { referrerContractorId: ref.contractorId, kind: "PEER_CONTRACTOR", status: "VERIFIED" } });
      await notify({ audience: "CONTRACTOR", contractorId: ref.contractorId, kind: "REFERRAL_CREDIT", title: peers >= 3 ? "🏅 Founding Detroit Pro unlocked + free month" : "You earned a free month", body: `${c.legalName} just got verified through your referral.${peers >= 3 ? " You've referred 3 verified pros — the Founding Detroit Pro badge is now on your profile." : ` ${3 - peers} more verified referral(s) unlocks the Founding Detroit Pro badge.`}`, link: "/contractor/referrals", channels: ["IN_APP", "EMAIL"] });
    }
  }
  await audit(actor, `contractor.${status.toLowerCase()}`, "ContractorProfile", id, { name: c.legalName });
  return { ok: true, name: c.legalName };
}

export async function issueTrial(target: { registrationId?: string; contractorId?: string }, actor: string) {
  if (target.registrationId) {
    const w = await prisma.workshopRegistration.update({ where: { id: target.registrationId }, data: { trialCodeIssued: PRICING.promoCode } });
    await prisma.user.upsert({ where: { email: w.email }, update: {}, create: { email: w.email, name: w.name, role: "CONTRACTOR", orgName: w.companyName } });
    await audit(actor, "trial.issued", "WorkshopRegistration", w.id, { name: w.name });
    return { ok: true, name: w.name };
  }
  if (target.contractorId) {
    const c = await prisma.contractorProfile.update({ where: { id: target.contractorId }, data: { subscriptionStatus: "TRIAL", trialEndsAt: new Date(Date.now() + PRICING.promoTrialDays * 86_400_000) } });
    await notify({ audience: "CONTRACTOR", contractorId: c.id, kind: "TRIAL_ISSUED", title: "60 days free — BIGPIVOT60 applied", body: "Your marketplace membership is free for the next 60 days.", channels: ["IN_APP", "EMAIL", "SMS"] });
    await audit(actor, "trial.issued", "ContractorProfile", c.id, { name: c.legalName });
    return { ok: true, name: c.legalName };
  }
  return { ok: false, error: "No recipient." };
}
