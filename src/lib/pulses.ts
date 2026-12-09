// "Jolts of Energy" pulse engine: scheduled (from the automation loop) or sent now from the Architect drawer.
import { prisma } from "./prisma";
import { notify } from "./notify";
import { audit } from "./audit";
import { tierFor } from "./trust";
import { SEASONAL, currentSeasonIndex } from "./constants";
import { usd } from "./fees";

export const PULSES = {
  MONDAY_BID_DROP: { label: "Monday Morning Bid Drop", schedule: "Every Monday morning", blurb: "Each contractor gets this week's open bids in their trade." },
  SEASONAL_WAKEUP: { label: "30-Day Seasonal Demand Wake-Up", schedule: "Every 30 days", blurb: "Tells trades what buyers are about to procure this season." },
  LOW_COMPETITION_NUDGE: { label: "48-Hour Low-Competition Scope Nudge", schedule: "When a scope is 48 hrs old with < 2 quotes", blurb: "Pushes matching pros toward scopes that need more quotes." },
  RFQ_CLOSING_24H: { label: "24-Hour RFQ Closing Countdown", schedule: "24 hrs before a City/DHC bid closes", blurb: "Last call to matching trades before a solicitation closes." },
  MONTHLY_LEADERBOARD: { label: "Monthly Detroit Contractor Leaderboard", schedule: "1st of every month", blurb: "Top Trust Scores and completed jobs — friendly competition." },
} as const;
export type PulseKind = keyof typeof PULSES;
export const isPulseKind = (k: string): k is PulseKind => k in PULSES;

const DAY = 86_400_000;
type Msg = { contractorId: string; title: string; body: string; link: string; dedupe?: string };

async function buildMessages(kind: PulseKind): Promise<Msg[]> {
  const verified = await prisma.contractorProfile.findMany({ where: { verificationStatus: "VERIFIED" }, include: { references: { where: { verified: true }, select: { id: true } } } });
  const now = Date.now();
  if (kind === "MONDAY_BID_DROP") {
    const [digest, jobs] = await Promise.all([
      prisma.municipalBidDigest.findMany({ where: { closeDate: { gte: new Date() } } }),
      prisma.jobPosting.findMany({ where: { status: "OPEN" } }),
    ]);
    return verified.flatMap((c) => {
      const d = digest.filter((x) => x.tradeCategory === c.primaryTrade).length;
      const j = jobs.filter((x) => x.tradeCategory === c.primaryTrade).length;
      if (!d && !j) return [];
      return [{ contractorId: c.id, title: `☕ Monday Bid Drop: ${d + j} open in ${c.primaryTrade}`, body: `${d} City/DHC solicitation(s) and ${j} buyer scope(s) are waiting. Get your quotes in early this week.`, link: "/bids" }];
    });
  }
  if (kind === "SEASONAL_WAKEUP") {
    const s = SEASONAL[(currentSeasonIndex() + 0) % 4];
    const next = SEASONAL[(currentSeasonIndex() + 1) % 4];
    return verified.filter((c) => s.trades.includes(c.primaryTrade) || next.trades.includes(c.primaryTrade)).map((c) => ({
      contractorId: c.id, title: `🔥 ${s.season} demand is here for ${c.primaryTrade}`, body: `${s.note}. Next up (${next.season}): ${next.trades.join(", ")}. Update your capability statement now.`, link: "/contractor",
    }));
  }
  if (kind === "LOW_COMPETITION_NUDGE") {
    const jobs = await prisma.jobPosting.findMany({ where: { status: "OPEN", createdAt: { lte: new Date(now - 2 * DAY) } }, include: { _count: { select: { bids: true } } } });
    return jobs.filter((j) => j._count.bids < 2).flatMap((j) =>
      verified.filter((c) => c.primaryTrade === j.tradeCategory).map((c) => ({
        contractorId: c.id, title: `⚡ Only ${j._count.bids} quote(s) so far: ${j.title}`, body: `${usd(j.budgetMin)}–${usd(j.budgetMax)} · low competition — a strong quote today has great odds.`, link: "/bids", dedupe: `pulse-low:${j.id}:${c.id}`,
      })),
    );
  }
  if (kind === "RFQ_CLOSING_24H") {
    const closing = await prisma.municipalBidDigest.findMany({ where: { closeDate: { gte: new Date(), lte: new Date(now + DAY) } } });
    return closing.flatMap((d) => verified.filter((c) => c.primaryTrade === d.tradeCategory).map((c) => ({
      contractorId: c.id, title: `⏰ Closes in < 24 hrs: ${d.negotiationId}`, body: `${d.title}. Use "Assemble Bid Packet" to be submission-ready in one click.`, link: "/bids", dedupe: `closing:${d.id}:${c.id}`,
    })));
  }
  // MONTHLY_LEADERBOARD
  const ranked = verified.map((c) => ({ c, t: tierFor({ ...c, verifiedReferences: c.references.length }) })).sort((a, b) => b.t.score - a.t.score);
  const top = ranked.slice(0, 5).map((r, i) => `${i + 1}. ${r.c.dbaName ?? r.c.legalName} (${r.t.score})`).join(" · ");
  return ranked.map((r, i) => ({ contractorId: r.c.id, title: `🏆 Detroit Contractor Leaderboard — you're #${i + 1}`, body: `Top 5: ${top}. Faster responses and verified references move you up.`, link: "/contractor" }));
}

export async function previewPulse(kind: PulseKind) {
  const msgs = await buildMessages(kind);
  return { recipients: msgs.length, sample: msgs[0] ? `${msgs[0].title} — ${msgs[0].body}` : "No matching recipients right now." };
}

export async function sendPulse(kind: PulseKind, trigger: "SCHEDULED" | "MANUAL", actor: string, periodKey = "") {
  const msgs = await buildMessages(kind);
  let sent = 0;
  for (const m of msgs) {
    const n = await notify({ audience: "CONTRACTOR", contractorId: m.contractorId, kind: `PULSE_${kind}`, title: m.title, body: m.body, link: m.link, channels: ["IN_APP", "EMAIL", "SMS"], dedupeKey: m.dedupe ?? (trigger === "SCHEDULED" ? `pulse:${kind}:${periodKey}:${m.contractorId}` : undefined) });
    if (n) sent++;
  }
  const sample = msgs[0] ? `${msgs[0].title} — ${msgs[0].body}` : "";
  await prisma.pulseRun.create({ data: { kind, trigger, recipients: sent, sample, periodKey } });
  await audit(actor, "pulse.sent", "PulseRun", kind, { trigger, recipients: sent });
  return { recipients: sent, sample };
}

// Called by the automation loop: decides which scheduled pulses are due (each fires once per period).
export async function runScheduledPulses() {
  const now = new Date();
  const detroit = new Date(now.toLocaleString("en-US", { timeZone: "America/Detroit" }));
  const due: { kind: PulseKind; period: string }[] = [];
  const weekKey = `${detroit.getFullYear()}-W${Math.ceil(((detroit.getTime() - new Date(detroit.getFullYear(), 0, 1).getTime()) / DAY + 1) / 7)}`;
  if (detroit.getDay() === 1 && detroit.getHours() >= 7) due.push({ kind: "MONDAY_BID_DROP", period: weekKey });
  if (detroit.getDate() === 1 && detroit.getHours() >= 9) due.push({ kind: "MONTHLY_LEADERBOARD", period: `${detroit.getFullYear()}-${detroit.getMonth() + 1}` });
  const lastSeasonal = await prisma.pulseRun.findFirst({ where: { kind: "SEASONAL_WAKEUP" }, orderBy: { createdAt: "desc" } });
  if (!lastSeasonal || now.getTime() - lastSeasonal.createdAt.getTime() > 30 * DAY) due.push({ kind: "SEASONAL_WAKEUP", period: now.toISOString().slice(0, 10) });
  due.push({ kind: "LOW_COMPETITION_NUDGE", period: "event" }, { kind: "RFQ_CLOSING_24H", period: "event" });
  const actions: string[] = [];
  for (const d of due) {
    if (d.period !== "event" && (await prisma.pulseRun.findFirst({ where: { kind: d.kind, periodKey: d.period } }))) continue;
    const r = await sendPulse(d.kind, "SCHEDULED", "automation", d.period);
    if (r.recipients) actions.push(`Pulse "${PULSES[d.kind].label}" → ${r.recipients} contractor(s)`);
    else if (d.period === "event") await prisma.pulseRun.deleteMany({ where: { kind: d.kind, trigger: "SCHEDULED", recipients: 0 } });
  }
  return actions;
}
