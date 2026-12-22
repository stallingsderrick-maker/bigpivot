import { prisma } from "./prisma";
import { stripeMode } from "./stripe";
import { getStatus } from "./status";
import { notify } from "./notify";
import { ensureSecretEnv } from "./secrets";
import type { FeedStatus } from "./bidfeed";
import type { AutomationReport } from "./automations";

export type Check = { name: string; ok: boolean; detail: string };

export async function healthReport() {
  ensureSecretEnv();
  const checks: Check[] = [];
  const t0 = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.push({ name: "Database", ok: true, detail: `responded in ${Date.now() - t0} ms` });
  } catch (e) {
    checks.push({ name: "Database", ok: false, detail: e instanceof Error ? e.message : "unreachable" });
  }
  const auto = await getStatus<AutomationReport>("automations.lastRun").catch(() => null);
  const ageMin = auto ? (Date.now() - auto.updatedAt.getTime()) / 60000 : Infinity;
  const startingUp = process.uptime() < 600;
  checks.push({
    name: "Automation engine",
    ok: ageMin < 15 || (!auto && startingUp),
    detail: auto ? `last run ${Math.round(ageMin)} min ago (${auto.value.actions.length} actions)` : startingUp ? "starting up — first run within a minute" : "has not run",
  });
  const feed = await getStatus<FeedStatus>("bidFeed").catch(() => null);
  checks.push({ name: "Bid feed", ok: !feed || feed.value.state !== "CACHED_FALLBACK", detail: feed?.value.message ?? "not checked yet" });
  const sm = stripeMode();
  checks.push({ name: "Payments (Stripe)", ok: true, detail: sm === "off" ? "Demo payments (add STRIPE_SECRET_KEY to take real payments)" : sm === "test" ? "Stripe TEST mode — fake cards only" : "Stripe LIVE — real money" });
  checks.push({ name: "AI Co-Pilot", ok: true, detail: process.env.ANTHROPIC_API_KEY ? "Claude connected" : "Demo brain (add ANTHROPIC_API_KEY for full AI)" });
  checks.push({ name: "GitHub change requests", ok: true, detail: process.env.GITHUB_TOKEN ? "live (opens issues/PRs)" : "simulated (add GITHUB_TOKEN)" });
  checks.push({ name: "Email / SMS delivery", ok: true, detail: "simulated — messages are logged in the notification center" });
  const ok = checks.every((c) => c.ok);
  return { ok, checkedAt: new Date().toISOString(), checks };
}

// Called by the watchdog: alerts the Super Admin (simulated SMS + email) at most once an hour per failure.
export async function alertIfUnhealthy() {
  const r = await healthReport();
  const hour = new Date().toISOString().slice(0, 13);
  for (const c of r.checks.filter((x) => !x.ok)) {
    await notify({ audience: "SUPER_ADMIN", kind: "OUTAGE", title: `Watchdog: ${c.name} needs attention`, body: c.detail, link: "/admin", channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: `outage:${c.name}:${hour}` });
  }
  return r;
}
