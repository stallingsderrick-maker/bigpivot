import { headers } from "next/headers";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getRole, isAdmin } from "@/lib/role";
import { gateChecks } from "@/lib/gate";
import { parseJson } from "@/lib/public";
import { tierFor } from "@/lib/trust";
import { getRollouts, MODULES, MODULE_KEYS } from "@/lib/rollouts";
import { runAutomations } from "@/lib/automations";
import { notFound } from "next/navigation";
import { AdminDashboard } from "./AdminDashboard";
import { getSettings } from "@/lib/settings";
import { aiAvailable } from "@/lib/ai";

export const metadata = { title: "Admin Dashboard · Big Pivot" };

export default async function AdminPage() {
  const role = await getRole();
  if (!isAdmin(role)) notFound();
  await runAutomations();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const checkinUrl = `${proto}://${host}/workshop/checkin`;

  const [pending, roster, digest, workshop, rollouts] = await Promise.all([
    prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" }, orderBy: { createdAt: "desc" }, include: { references: true, subCOIs: true } }),
    prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, include: { references: { where: { verified: true }, select: { id: true } } }, orderBy: { legalName: "asc" } }),
    prisma.municipalBidDigest.findMany({ orderBy: { closeDate: "asc" } }),
    prisma.workshopRegistration.findMany({ orderBy: { createdAt: "desc" } }),
    getRollouts(),
  ]);
  const [settings, buyers, jobs, escrows] = await Promise.all([getSettings(), prisma.user.count({ where: { role: { startsWith: "BUYER" } } }), prisma.jobPosting.count(), prisma.escrowTransaction.count()]);
  const qrSvg = await QRCode.toString(checkinUrl, { type: "svg", margin: 1, width: 220, color: { dark: "#1E3A8A", light: "#FFFFFF" } });
  // Modules Derrick has published to the shared dashboard (Regina sees nothing else).
  const published = MODULE_KEYS.filter((k) => rollouts[k]).map((k) => ({ key: k, label: MODULES[k].label }));

  return (
    <AdminDashboard
      name={role === "SUPER_ADMIN" ? "Derrick" : "Regina"}
      packets={pending.map((p) => ({
        id: p.id, legalName: p.legalName, dbaName: p.dbaName, entityType: p.entityType, trade: p.primaryTrade, zip: p.zipCode, einMasked: p.einMasked,
        lara: p.laraLicenseNumber, laraVerified: p.laraVerified, gl: p.glCoverageAmount, glExpires: p.glExpiresAt.toISOString(), w9: p.w9OnFile, bank: p.bankNameMatch,
        additionalInsured: p.additionalInsuredEntities, badges: parseJson<string[]>(p.badgesJson, []), createdAt: p.createdAt.toISOString(),
        refsVerified: p.references.filter((r) => r.verified).length, refsTotal: p.references.length, subs: p.subCOIs.length, checks: gateChecks(p),
      }))}
      roster={roster.map((c) => {
        const t = tierFor({ ...c, verifiedReferences: c.references.length });
        return { id: c.id, name: c.dbaName ?? c.legalName, trade: c.primaryTrade, zip: c.zipCode, tier: t.tier, score: t.score, glExpires: c.glExpiresAt.toISOString(), sub: c.subscriptionStatus, badges: parseJson<string[]>(c.badgesJson, []) };
      })}
      digest={digest.map((d) => ({ id: d.id, negotiationId: d.negotiationId, title: d.title, type: d.solicitationType, trade: d.tradeCategory, department: d.department, closeDate: d.closeDate.toISOString(), isSample: d.isSample }))}
      workshop={workshop.map((w) => ({ id: w.id, name: w.name, email: w.email, company: w.companyName, tier: w.tier, code: w.trialCodeIssued, checkedIn: w.checkedIn }))}
      qrSvg={qrSvg}
      checkinUrl={checkinUrl}
      published={published}
      blueprint={{
        fees: { standardFeePct: settings.standardFeePct, largeFeePct: settings.largeFeePct, threshold: settings.threshold, inspectionDays: settings.inspectionDays },
        subscription: settings.subscriptionMonthly,
        counts: { verified: roster.length, pending: pending.length, buyers, jobs, escrows },
        integrations: { ai: aiAvailable(), github: !!process.env.GITHUB_TOKEN },
      }}
    />
  );
}
