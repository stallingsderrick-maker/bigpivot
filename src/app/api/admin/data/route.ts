import { getRole } from "@/lib/role";
import { canUseModule, getRollouts, isModuleKey, MODULES, MODULE_KEYS } from "@/lib/rollouts";
import { prisma } from "@/lib/prisma";
import { radarItems, RADAR_BRIEF } from "@/lib/radar";
import { healthReport } from "@/lib/health";
import { revenueSnapshot, DEFAULT_ASSUMPTIONS } from "@/lib/revenue";
import { grantScorecard, METRIC_LABELS } from "@/lib/grants";
import { PULSES, previewPulse } from "@/lib/pulses";
import { getSettings, SETTING_DEFS } from "@/lib/settings";
import { reginaEnabled } from "@/lib/access";
import { getSiteFeatures, SITE_FEATURES, SITE_FEATURE_KEYS } from "@/lib/sitefeatures";
import { feedbackSummary } from "@/lib/visitorfeedback";

export const dynamic = "force-dynamic";

// One data endpoint for every back-pocket module. Derrick always passes; Regina only for rolled-out modules.
export async function GET(req: Request) {
  const role = await getRole();
  const key = new URL(req.url).searchParams.get("module") ?? "";
  if (key === "rollouts") {
    if (role !== "SUPER_ADMIN") return new Response("Not found", { status: 404 });
    const r = await getRollouts();
    const sf = await getSiteFeatures();
    return Response.json({ reginaAccess: await reginaEnabled(), siteFeatures: SITE_FEATURE_KEYS.map((k) => ({ key: k, label: SITE_FEATURES[k].label, blurb: SITE_FEATURES[k].blurb, enabled: sf[k] })), modules: MODULE_KEYS.map((k) => ({ key: k, ...MODULES[k], enabled: r[k] })) });
  }
  if (!isModuleKey(key) || !(await canUseModule(role, key))) return new Response("Not found", { status: 404 });

  switch (key) {
    case "radar":
      return Response.json({ items: await radarItems() });
    case "competitor":
      return Response.json(RADAR_BRIEF);
    case "watchdog":
      return Response.json(await healthReport());
    case "revenue":
      return Response.json({ snap: await revenueSnapshot(), defaults: DEFAULT_ASSUMPTIONS });
    case "grants":
      return Response.json({ ...(await grantScorecard()), labels: METRIC_LABELS });
    case "pulses": {
      const [runs, previews] = await Promise.all([
        prisma.pulseRun.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
        Promise.all((Object.keys(PULSES) as (keyof typeof PULSES)[]).map(async (k) => ({ key: k, ...PULSES[k], ...(await previewPulse(k)) }))),
      ]);
      return Response.json({ pulses: previews, runs });
    }
    case "pricing": {
      const s = await getSettings();
      return Response.json({ settings: Object.entries(SETTING_DEFS).map(([k, d]) => ({ key: k, label: d.label, value: s[k], min: d.min, max: d.max })) });
    }
    case "audit": {
      const [log, dispatch] = await Promise.all([
        prisma.auditEvent.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
        prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 80, select: { id: true, audience: true, channel: true, title: true, deliveryStatus: true, createdAt: true } }),
      ]);
      return Response.json({ log, dispatch });
    }
    case "escrow":
      return Response.json({ escrows: await prisma.escrowTransaction.findMany({ include: { job: { select: { title: true } } }, orderBy: { createdAt: "desc" } }) });
    case "references":
      return Response.json({ refs: await prisma.contractorReference.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, contactName: true, companyName: true, projectSummary: true, verified: true, rating: true, comment: true, claimedBuyer: true, verificationToken: true, contractor: { select: { legalName: true } } } }) });
    case "disputes": {
      const ds = await prisma.dispute.findMany({ orderBy: { createdAt: "desc" }, include: { escrow: { include: { job: { include: { buyer: { select: { orgName: true } } } }, proofs: { take: 1 } } } } });
      const names = Object.fromEntries((await prisma.contractorProfile.findMany({ select: { id: true, legalName: true } })).map((c) => [c.id, c.legalName]));
      return Response.json({
        disputes: ds.map((d) => ({
          id: d.id, job: d.escrow.job.title, buyer: d.escrow.job.buyer.orgName, contractor: d.escrow.contractorId ? names[d.escrow.contractorId] : "", amount: d.escrow.totalAmount,
          reason: d.reason, buyerEvidence: d.buyerEvidence, contractorEvidence: d.contractorEvidence, summary: d.summary, status: d.status, resolution: d.resolution, escrowId: d.escrowId,
          photos: d.escrow.proofs[0] ? { before: d.escrow.proofs[0].beforeImage, after: d.escrow.proofs[0].afterImage } : null, createdAt: d.createdAt,
        })),
      });
    }
    case "feedback":
      return Response.json(await feedbackSummary());
    case "copilot":
      return Response.json({ ok: true });
  }
}
