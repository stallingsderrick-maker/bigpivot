import type Anthropic from "@anthropic-ai/sdk";
import { prisma } from "./prisma";
import { MODEL, aiAvailable, claude } from "./ai";
import { forecast, revenueSnapshot } from "./revenue";
import { radarItems, RADAR_BRIEF } from "./radar";
import { healthReport } from "./health";
import { runAutomations } from "./automations";
import { getSettings, SETTING_DEFS, validateSetting } from "./settings";
import { usd } from "./fees";
import { audit } from "./audit";

type Msg = Anthropic.Beta.BetaMessageParam;

const SYSTEM = `You are the Big Pivot Co-Pilot: the AI operations manager for Big Pivot / Sedart Trades Marketplace, working for Derrick (Super Admin). Regina is the Ops Director (51% owner); Derrick is 49%.

The business: a Detroit marketplace connecting pre-vetted skilled trades with the City of Detroit, Detroit Housing Commission (DHC), school districts (UPrep), property managers (Continental Management) and commercial/residential buyers. "No Jack Legs" gate: only LLC/Corp contractors with EIN, W-9 (Rev. 3-2024), business bank name match, Michigan LARA license, $1M+ GL (ACORD 25) and Net-30/45 capacity can be listed or bid. Revenue: contractor subscriptions ($49 Pro / $99 Elite, BIGPIVOT60 = 60-day trial), escrow fees (standard % under the threshold, lower % on large commercial/gov jobs, Municipal Elite discount), $199 capability statements, Concierge Bid-Ready ($1,000 organized / $1,500 disorganized), 1.5% invoice-factoring referrals, and the Big Pivot Workshop (Power/Elite/VIP).

How you work:
- Use your tools to look at real records before answering. You can see everything on the platform, including the full audit log and past Co-Pilot conversations. Never guess numbers; say what data you used.
- Be proactive: point out risks, money left on the table, and things that would make contractors, buyers, Regina and Derrick happier. Give a clear recommendation, then the reasoning.
- You never change anything directly. Settings changes go through propose_setting_change, and site/feature changes through propose_code_change; Derrick approves with one click. Tell him a proposal is waiting for approval.
- Sensitive data (raw EINs, W-9 files, bank numbers) is never available to you and must never be requested or displayed.
- Much of the current data is demo/sample data; say so when it matters for a decision.
- Keep answers short and scannable: a few bullets or a small table, plain language, no jargon. Use dollar amounts.`;

const TOOLS: Anthropic.Beta.BetaTool[] = [
  { name: "get_platform_snapshot", description: "Current counts and status across the platform: contractors by status/trade, open jobs and bids, escrow by status, disputes, notifications, settings.", input_schema: { type: "object", properties: {} } },
  { name: "revenue_report", description: "Earned revenue to date by stream, MRR, trials, pending escrow fees, last-30-day revenue, and the 51/49 split.", input_schema: { type: "object", properties: {} } },
  {
    name: "forecast_revenue",
    description: "Project revenue over N days across all streams with net 51% Regina / 49% Derrick split. Use for what-if questions (more contractors, specific jobs, different fees or assumptions).",
    input_schema: {
      type: "object",
      properties: {
        days: { type: "integer", description: "Projection window, e.g. 30, 90, 365" },
        extra_contractors: { type: "integer", description: "One-time additional contractor signups at the start (they go through the 60-day trial)" },
        extra_jobs: { type: "array", description: "One-time extra jobs", items: { type: "object", properties: { count: { type: "integer" }, avg_value: { type: "number" } }, required: ["count", "avg_value"] } },
        standard_fee_pct: { type: "number" },
        large_fee_pct: { type: "number" },
        subscription_monthly: { type: "number" },
        jobs_per_month: { type: "number" },
        avg_job_value: { type: "number" },
        new_contractors_per_month: { type: "number" },
        trial_conversion_pct: { type: "number" },
      },
      required: ["days"],
    },
  },
  { name: "list_alerts", description: "Money & Risk Radar: expiring insurance, coverage gaps on open RFPs, stalled onboarding, disputes, fees about to release, trials ending.", input_schema: { type: "object", properties: {} } },
  {
    name: "query_records",
    description: "Look up records. entity: contractors | pending_contractors | jobs | bids | escrows | disputes | references | workshop | notifications | audit_log | bid_digest | change_requests | past_conversations. Optional text filter.",
    input_schema: { type: "object", properties: { entity: { type: "string" }, filter: { type: "string" }, limit: { type: "integer" } }, required: ["entity"] },
  },
  { name: "competitor_radar", description: "Briefing on competitors (Thumbtack, Angi, Housing Agency Marketplace), procurement rule changes and growth ideas.", input_schema: { type: "object", properties: {} } },
  { name: "system_health", description: "Watchdog: database, automation engine, bid feed, AI, GitHub and messaging status.", input_schema: { type: "object", properties: {} } },
  { name: "run_automations", description: "Run the zero-touch automation engine now (auto-release payouts, insurance reminders, coverage alerts, dispute routing). Safe to run any time.", input_schema: { type: "object", properties: {} } },
  {
    name: "propose_setting_change",
    description: `Propose changing a live platform setting. Derrick must approve. Keys: ${Object.entries(SETTING_DEFS).map(([k, d]) => `${k} (${d.label})`).join("; ")}.`,
    input_schema: { type: "object", properties: { key: { type: "string" }, value: { type: "number" }, reason: { type: "string" } }, required: ["key", "value", "reason"] },
  },
  {
    name: "propose_code_change",
    description: "Turn a plain-English request for a UI/feature change into a structured spec. After Derrick approves, it becomes a GitHub issue that Claude implements as a pull request.",
    input_schema: { type: "object", properties: { title: { type: "string" }, spec: { type: "string", description: "Markdown spec: goal, user story, acceptance criteria, pages/files likely affected, risks" } }, required: ["title", "spec"] },
  },
];

const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export async function executeTool(name: string, input: Record<string, unknown>, threadId: string): Promise<unknown> {
  switch (name) {
    case "get_platform_snapshot": {
      const [byStatus, byTrade, jobs, bids, escrow, disputes, unread, settings] = await Promise.all([
        prisma.contractorProfile.groupBy({ by: ["verificationStatus"], _count: true }),
        prisma.contractorProfile.groupBy({ by: ["primaryTrade"], where: { verificationStatus: "VERIFIED" }, _count: true }),
        prisma.jobPosting.groupBy({ by: ["status"], _count: true }),
        prisma.bidSubmission.count(),
        prisma.escrowTransaction.groupBy({ by: ["status"], _count: true, _sum: { totalAmount: true, platformFeeAmount: true } }),
        prisma.dispute.count({ where: { status: { not: "RESOLVED" } } }),
        prisma.notification.count({ where: { readAt: null, audience: { in: ["SUPER_ADMIN", "OPS_DIRECTOR"] } } }),
        getSettings(),
      ]);
      return { contractorsByStatus: byStatus, verifiedByTrade: byTrade, jobsByStatus: jobs, totalBids: bids, escrowByStatus: escrow, openDisputes: disputes, unreadAdminNotifications: unread, settings };
    }
    case "revenue_report": {
      const s = await revenueSnapshot();
      return { ...s, split: { regina51: Math.round(s.gross * 0.51), derrick49: Math.round(s.gross * 0.49), note: "Split shown on gross; forecasts apply it to net after processing costs." } };
    }
    case "forecast_revenue": {
      const days = Math.max(1, Math.min(730, num(input.days) ?? 90));
      const extraJobs = Array.isArray(input.extra_jobs)
        ? (input.extra_jobs as Record<string, unknown>[]).map((j) => ({ count: num(j.count) ?? 0, avgValue: num(j.avg_value) ?? 0 })).filter((j) => j.count > 0 && j.avgValue > 0)
        : [];
      return forecast({
        days,
        extraContractors: num(input.extra_contractors),
        extraJobs,
        overrides: { jobsPerMonth: num(input.jobs_per_month), avgJobValue: num(input.avg_job_value), newContractorsPerMonth: num(input.new_contractors_per_month), trialConversionPct: num(input.trial_conversion_pct) },
        feeOverrides: { standardFeePct: num(input.standard_fee_pct), largeFeePct: num(input.large_fee_pct), subscriptionMonthly: num(input.subscription_monthly) },
      });
    }
    case "list_alerts":
      return radarItems();
    case "competitor_radar":
      return RADAR_BRIEF;
    case "system_health":
      return healthReport();
    case "run_automations":
      return runAutomations({ force: true });
    case "query_records":
      return queryRecords(str(input.entity), str(input.filter), Math.min(50, num(input.limit) ?? 15), threadId);
    case "propose_setting_change": {
      const key = str(input.key);
      const value = num(input.value);
      if (value === undefined) return { error: "value must be a number" };
      const err = validateSetting(key, value);
      if (err) return { error: err };
      const current = (await getSettings())[key];
      const cr = await prisma.changeRequest.create({
        data: { kind: "SETTING", title: `${SETTING_DEFS[key].label}: ${current} → ${value}`, spec: str(input.reason), payloadJson: JSON.stringify({ key, value }) },
      });
      await audit("copilot", "change.proposed", "ChangeRequest", cr.id, { key, from: current, to: value });
      return { proposed: true, changeRequestId: cr.id, note: "Waiting for Derrick's one-click approval in the Co-Pilot panel." };
    }
    case "propose_code_change": {
      const cr = await prisma.changeRequest.create({ data: { kind: "CODE", title: str(input.title, "Site change"), spec: str(input.spec) } });
      await audit("copilot", "change.proposed", "ChangeRequest", cr.id, { kind: "CODE" });
      return { proposed: true, changeRequestId: cr.id, note: "Waiting for approval. On approval it becomes a GitHub issue for Claude to implement as a pull request (or is saved as a simulated spec if GitHub isn't connected)." };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

async function queryRecords(entity: string, filter: string, limit: number, threadId: string) {
  const f = filter ? { contains: filter } : undefined;
  switch (entity) {
    case "contractors":
    case "pending_contractors":
      return prisma.contractorProfile.findMany({
        where: { verificationStatus: entity === "pending_contractors" ? "PENDING" : undefined, ...(f ? { OR: [{ legalName: f }, { primaryTrade: f }, { zipCode: f }] } : {}) },
        select: { id: true, legalName: true, primaryTrade: true, verificationStatus: true, zipCode: true, googleRating: true, avgResponseHours: true, completedJobs: true, disputesCount: true, glCoverageAmount: true, glExpiresAt: true, subscriptionStatus: true, trialEndsAt: true, badgesJson: true, einMasked: true, createdAt: true },
        take: limit,
      });
    case "jobs":
      return prisma.jobPosting.findMany({ where: f ? { OR: [{ title: f }, { tradeCategory: f }] } : {}, include: { buyer: { select: { orgName: true } }, _count: { select: { bids: true } } }, orderBy: { createdAt: "desc" }, take: limit });
    case "bids":
      return prisma.bidSubmission.findMany({ include: { job: { select: { title: true } }, contractor: { select: { legalName: true } }, team: true }, orderBy: { createdAt: "desc" }, take: limit });
    case "escrows":
      return prisma.escrowTransaction.findMany({ include: { job: { select: { title: true } } }, orderBy: { createdAt: "desc" }, take: limit });
    case "disputes":
      return prisma.dispute.findMany({ include: { escrow: { include: { job: { select: { title: true } } } } }, orderBy: { createdAt: "desc" }, take: limit });
    case "references":
      return prisma.contractorReference.findMany({ select: { contactName: true, companyName: true, verified: true, rating: true, claimedBuyer: true, contractor: { select: { legalName: true } } }, take: limit });
    case "workshop":
      return prisma.workshopRegistration.findMany({ orderBy: { createdAt: "desc" }, take: limit });
    case "notifications":
      return prisma.notification.findMany({ where: f ? { OR: [{ title: f }, { body: f }] } : {}, orderBy: { createdAt: "desc" }, take: limit });
    case "audit_log":
      return prisma.auditEvent.findMany({ where: f ? { OR: [{ action: f }, { actor: f }, { detailJson: f }] } : {}, orderBy: { createdAt: "desc" }, take: limit });
    case "bid_digest":
      return prisma.municipalBidDigest.findMany({ orderBy: { closeDate: "asc" }, take: limit });
    case "change_requests":
      return prisma.changeRequest.findMany({ orderBy: { createdAt: "desc" }, take: limit });
    case "past_conversations":
      return prisma.copilotMessage.findMany({
        where: { threadId: { not: threadId }, displayText: f ?? { not: "" } },
        select: { threadId: true, role: true, displayText: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
    default:
      return { error: `Unknown entity "${entity}"` };
  }
}

// ------------------------------------------------------------------ conversation loop
export async function loadThread(threadId: string) {
  return prisma.copilotMessage.findMany({ where: { threadId }, orderBy: { createdAt: "asc" } });
}

async function save(threadId: string, role: "user" | "assistant", content: unknown, displayText: string, pagePath: string) {
  await prisma.copilotMessage.create({ data: { threadId, role, contentJson: JSON.stringify(content), displayText, pagePath } });
}

export async function chat(threadId: string, text: string, pagePath: string): Promise<{ reply: string; mode: "claude" | "demo" }> {
  const userContent = `[Derrick is viewing: ${pagePath || "/"} · ${new Date().toLocaleString("en-US", { timeZone: "America/Detroit" })} Detroit time]\n${text}`;
  await save(threadId, "user", userContent, text, pagePath);
  await audit("Derrick", "copilot.asked", "CopilotThread", threadId, { text: text.slice(0, 200) });

  if (!aiAvailable()) {
    const reply = await demoBrain(text, threadId);
    await save(threadId, "assistant", reply, reply, pagePath);
    return { reply, mode: "demo" };
  }

  // Full history replayed append-only (thinking blocks are passed back unchanged)
  const rows = await loadThread(threadId);
  const messages: Msg[] = rows.map((r) => ({ role: r.role as "user" | "assistant", content: JSON.parse(r.contentJson) }));
  let finalText = "";
  for (let i = 0; i < 12; i++) {
    const res = await claude().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools: TOOLS,
      messages,
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (res.stop_reason === "refusal") {
      finalText = "I can't help with that request.";
      break;
    }
    const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
    messages.push({ role: "assistant", content: res.content } as Msg);
    const isFinal = res.stop_reason !== "tool_use" && res.stop_reason !== "pause_turn";
    await save(threadId, "assistant", res.content, isFinal ? text : "", pagePath);
    if (res.stop_reason === "pause_turn") continue;
    if (res.stop_reason !== "tool_use") {
      finalText = text || (res.stop_reason === "max_tokens" ? "(My answer was cut off — ask me to continue.)" : "");
      break;
    }
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type !== "tool_use") continue;
      try {
        const out = await executeTool(block.name, (block.input ?? {}) as Record<string, unknown>, threadId);
        results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out).slice(0, 60_000) });
      } catch (e) {
        results.push({ type: "tool_result", tool_use_id: block.id, content: `Error: ${e instanceof Error ? e.message : "failed"}`, is_error: true });
      }
    }
    messages.push({ role: "user", content: results });
    await save(threadId, "user", results, "", pagePath);
  }
  return { reply: finalText || "Done.", mode: "claude" };
}

// ------------------------------------------------------------------ demo brain (no API key)
// Pattern-matched answers backed by the same tools, so the Co-Pilot is useful in demos.
async function demoBrain(text: string, threadId: string): Promise<string> {
  const t = text.toLowerCase();
  const nums = (re: RegExp) => { const m = t.match(re); return m ? Number(m[1].replace(/,/g, "")) : undefined; };
  const footer = "\n\n_Demo brain — add ANTHROPIC_API_KEY to switch me to Claude for open-ended questions._";

  const feeMatch = t.match(/(standard|escrow|large|commercial|gov\w*|elite)[^0-9]{0,40}?(\d+(?:\.\d+)?)\s*%/);
  if (/(change|set|make|lower|raise|update)/.test(t) && feeMatch) {
    const which = feeMatch[1];
    const key = /large|commercial|gov/.test(which) ? "largeFeePct" : /elite/.test(which) ? "eliteFeePct" : "standardFeePct";
    const value = Number(feeMatch[2]);
    const r = (await executeTool("propose_setting_change", { key, value, reason: `Requested in Co-Pilot: "${text}"` }, threadId)) as { error?: string };
    if (r.error) return r.error + footer;
    const f = (await executeTool("forecast_revenue", { days: 90, [key === "largeFeePct" ? "large_fee_pct" : "standard_fee_pct"]: value }, threadId)) as Awaited<ReturnType<typeof forecast>>;
    const base = await forecast({ days: 90 });
    return `**Proposal ready:** ${SETTING_DEFS[key].label} → **${value}%**.\n\n90-day impact: gross ${usd(base.gross)} → **${usd(f.gross)}** (${f.gross >= base.gross ? "+" : ""}${usd(f.gross - base.gross)}).\n\nClick **Approve** below to apply it across the site instantly, or Reject.${footer}`;
  }

  if (/project|forecast|next \d+ days|predict|what if|if we close/.test(t)) {
    const days = nums(/(\d+)\s*day/) ?? (t.includes("year") ? 365 : 90);
    const extraContractors = nums(/(\d+)\s*(?:new\s*)?contractors?/);
    const jobCount = nums(/(\d+)\s*(?:dhc|city|municipal|school|commercial)?\s*jobs?/);
    const avg = nums(/\$\s?([\d,]+)k?\s*(?:each|avg|average)?/) ?? 45000;
    const f = await forecast({ days, extraContractors, extraJobs: jobCount ? [{ count: jobCount, avgValue: avg }] : [] });
    const rows = Object.entries(f.streams).map(([k, v]) => `| ${k.replace(/([A-Z])/g, " $1")} | ${usd(v)} |`).join("\n");
    return `**${days}-day projection**${extraContractors ? ` with ${extraContractors} new contractors` : ""}${jobCount ? ` and ${jobCount} jobs at ~${usd(avg)}` : ""}:\n\n| Stream | Revenue |\n|---|---|\n${rows}\n| **Gross** | **${usd(f.gross)}** |\n| Processing (${f.assumptions.processingCostPct}%) | −${usd(f.costs)} |\n| **Net** | **${usd(f.net)}** |\n\nSplit: **Regina 51% ${usd(f.split.regina51)}** · **Derrick 49% ${usd(f.split.derrick49)}**. New contractors start paying after the 60-day BIGPIVOT60 trial.${footer}`;
  }

  if (/revenue|money|earn|income|mrr|how much/.test(t)) {
    const s = await revenueSnapshot();
    const rows = Object.values(s.streams).map((x) => `| ${x.label} | ${usd(x.earned)} | ${x.note} |`).join("\n");
    return `**Revenue to date: ${usd(s.gross)}** (last 30 days ≈ ${usd(s.last30)})\n\n| Stream | Earned | Notes |\n|---|---|---|\n${rows}\n\nSplit on gross: Regina ${usd(Math.round(s.gross * 0.51))} · Derrick ${usd(Math.round(s.gross * 0.49))}. ${usd(s.pendingFees)} more in fees is sitting in escrow.${footer}`;
  }

  if (/alert|risk|attention|check|watch|problem|issue|anything bad|radar/.test(t)) {
    const items = await radarItems();
    if (!items.length) return "All clear — nothing needs your attention right now." + footer;
    return `**${items.length} thing(s) on the radar:**\n\n${items.slice(0, 8).map((i) => `- ${i.severity === "high" ? "🔴" : i.severity === "medium" ? "🟠" : "🔵"} **${i.title}** — ${i.detail}${i.action ? ` _→ ${i.action}_` : ""}`).join("\n")}${footer}`;
  }

  if (/compet|thumbtack|angi|market|industry|procurement|section 3|davis/.test(t)) {
    return `**Competitor & procurement radar** (curated brief, ${RADAR_BRIEF.updated})\n\n${RADAR_BRIEF.competitors.map((c) => `- **${c.name}:** ${c.model} _Our edge:_ ${c.ourEdge}`).join("\n")}\n\n**Rules to watch:**\n${RADAR_BRIEF.procurement.map((p) => `- ${p}`).join("\n")}${footer}`;
  }

  if (/health|uptime|down|working|status|watchdog/.test(t)) {
    const h = await healthReport();
    return `**System health: ${h.ok ? "✅ all good" : "⚠️ needs attention"}**\n\n${h.checks.map((c) => `- ${c.ok ? "✅" : "⚠️"} **${c.name}:** ${c.detail}`).join("\n")}${footer}`;
  }

  if (/suggest|improve|better|idea|advice|grow|more money/.test(t)) {
    const s = await revenueSnapshot();
    return `**My top suggestions right now:**\n\n${RADAR_BRIEF.ideas.map((i) => `- ${i}`).join("\n")}\n- Convert the ${s.trials} BIGPIVOT60 trial(s): send each one a summary of the bids they were matched to before their trial ends.\n- Every completed job should become a Detroit Project Spotlight — free marketing on LinkedIn/Facebook.${footer}`;
  }

  if (/(add|build|create|change|redesign|make|put)\b.*\b(page|button|section|feature|banner|form|color|layout|site|dashboard)/.test(t)) {
    const spec = `## Request\n${text}\n\n## Acceptance criteria\n- Matches the white / municipal blue / gold design system\n- Works on mobile and desktop\n- \`npm run build\` passes\n\n## Notes\nDrafted by the Co-Pilot demo brain.`;
    await executeTool("propose_code_change", { title: text.slice(0, 80), spec }, threadId);
    return `I drafted a change request: **"${text.slice(0, 80)}"**. Approve it below and it becomes a GitHub issue that Claude implements as a pull request for you to review.${footer}`;
  }

  return `I can help with:\n- **Revenue** — "How much have we made?"\n- **Forecasts** — "Project our next 90 days if we close 40 contractors and 3 DHC jobs"\n- **Fee changes** — "Change standard escrow fee to 8%"\n- **Radar** — "What should I check into?"\n- **Competitors** — "What are Thumbtack and Angi doing?"\n- **Health** — "Is everything working?"\n- **Site changes** — "Add a testimonials section to the home page"${footer}`;
}
