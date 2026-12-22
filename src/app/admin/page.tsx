import { headers } from "next/headers";
import { stripeMode } from "@/lib/stripe";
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
import { PRICING } from "@/lib/fees";
import { cookies } from "next/headers";
import { getStatus } from "@/lib/status";
import { isFormat, isScheme } from "@/lib/looks";
import { getSiteFeatures, SITE_FEATURES, SITE_FEATURE_KEYS } from "@/lib/sitefeatures";

export const metadata = { title: "Admin Dashboard · Big Pivot" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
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
      initialTab={tab}
      settings={role === "SUPER_ADMIN" ? await settingsFor(`${proto}://${host}`) : null}
      marine={role === "SUPER_ADMIN" ? await marineFor() : null}
      blueprint={{
        fees: { standardFeePct: settings.standardFeePct, largeFeePct: settings.largeFeePct, threshold: settings.threshold, inspectionDays: settings.inspectionDays },
        subscription: settings.subscriptionMonthly,
        counts: { verified: roster.length, pending: pending.length, buyers, jobs, escrows },
        integrations: { ai: aiAvailable(), github: !!process.env.GITHUB_TOKEN, stripe: stripeMode() },
      }}
    />
  );
}

// Derrick-only Settings tab data (never built for Regina).
async function settingsFor(origin: string) {
  const jar = await cookies();
  const look = (await getStatus<{ scheme: string; format: string }>("site.look").catch(() => null))?.value;
  const siteScheme = isScheme(look?.scheme) ? look.scheme : "civic";
  const siteFormat = isFormat(look?.format) ? look.format : "compact";
  const cs = jar.get("bp_scheme")?.value, cf = jar.get("bp_format")?.value;
  const sf = await getSiteFeatures();
  const inviteUrl = `${origin}/join?promo=${PRICING.promoCode}`;
  return {
    scheme: isScheme(cs) ? cs : siteScheme, format: isFormat(cf) ? cf : siteFormat, siteScheme, siteFormat,
    features: SITE_FEATURE_KEYS.map((k) => ({ key: k, label: SITE_FEATURES[k].label, blurb: SITE_FEATURES[k].blurb, enabled: sf[k] })),
    inviteUrl, inviteQr: await QRCode.toString(inviteUrl, { type: "svg", margin: 1, width: 200 }),
  };
}

// Derrick-only Marine tab data.
async function marineFor() {
  const { getMarineFeatures, MARINE_FEATURES, MARINE_FEATURE_KEYS } = await import("@/lib/marine/features");
  const { ensureMarineSamples } = await import("@/lib/marine/samples");
  await ensureMarineSamples();
  const f = await getMarineFeatures();
  const [pros, boaters, jobs, open, groups, events, trips, msgs] = await Promise.all([
    prisma.marinePro.count(), prisma.boater.count(), prisma.marineJob.count(),
    prisma.marineJob.count({ where: { status: { notIn: ["COMPLETED", "DECLINED"] } } }),
    prisma.marineGroup.count(), prisma.marineEvent.count({ where: { startsAt: { gt: new Date() } } }), prisma.marineTrip.count(),
    prisma.marineMessage.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
  ]);
  return {
    features: MARINE_FEATURE_KEYS.map((k) => ({ key: k, label: MARINE_FEATURES[k].label, blurb: MARINE_FEATURES[k].blurb, phase: MARINE_FEATURES[k].phase, enabled: f[k] })),
    stats: [{ label: "Mechanics", value: pros }, { label: "Boaters", value: boaters }, { label: "Jobs", value: jobs }, { label: "Open jobs", value: open }, { label: "Groups", value: groups }, { label: "Upcoming events", value: events + " · " + trips + " trips" }],
    messages: msgs.map((m) => ({ id: m.id, to: m.to, channel: m.channel, body: m.body, status: m.status, at: m.createdAt.toISOString() })),
  };
}
