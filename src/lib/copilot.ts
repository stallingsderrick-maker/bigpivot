import type Anthropic from "@anthropic-ai/sdk";
import { redactSecrets } from "./secrets";
import { prisma } from "./prisma";
import { MODEL, aiAvailable, claude } from "./ai";
import { forecast, revenueSnapshot } from "./revenue";
import { radarItems, RADAR_BRIEF } from "./radar";
import { healthReport } from "./health";
import { runAutomations } from "./automations";
import { getSettings, SETTING_DEFS, validateSetting } from "./settings";
import { usd } from "./fees";
import { audit } from "./audit";
import { PULSES, isPulseKind, previewPulse } from "./pulses";

type Msg = Anthropic.Beta.BetaMessageParam;

const SYSTEM = `You are the Big Pivot Co-Pilot: the AI operations manager for Big Pivot / Sedart Trades Marketplace. You work for the two owners: Derrick (builder/architect, 49%) and Regina (operations, 51%). Each message says who is asking and what page they are looking at.

The business: a Detroit marketplace connecting pre-vetted skilled trades with the City of Detroit, Detroit Housing Commission (DHC), school districts (UPrep), property managers (Continental Management) and commercial/residential buyers. "No Jack Legs" gate: only LLC/Corp contractors with EIN, W-9 (Rev. 3-2024), business bank name match, Michigan LARA license, $1M+ GL (ACORD 25) and Net-30/45 capacity can be listed or bid. Revenue: contractor subscriptions ($49 Pro / $99 Elite, BIGPIVOT60 = 60-day trial), escrow fees (standard % under the threshold, lower % on large commercial/gov jobs, Municipal Elite discount), $199 capability statements, Concierge Bid-Ready ($1,000 organized / $1,500 disorganized), 1.5% invoice-factoring referrals, and the Big Pivot Workshop (Power/Elite/VIP).

How you work:
- Use your tools to look at real records before answering. You can see everything on the platform, including the full audit log and past Co-Pilot conversations. Never guess numbers; say what data you used.
- Be proactive: point out risks, money left on the table, and things that would make contractors, buyers, Regina and Derrick happier. Give a clear recommendation, then the reasoning.
- Every message starts with live context: who is asking, the page path, its filters and heading, a snapshot of the text on screen, and live database counts. Use it so the user never has to explain where they are; "this page" / "this section" means what's on screen.
- Derrick often talks to you by voice. Keep spoken-style answers short and conversational, and ask one clarifying question when a change request is vague.
- Admin page comments (query_records entity comments) are notes Derrick and Regina left on specific pages; review them and turn good ones into propose_code_change specs.
- You never change anything directly. You prepare 1-click confirmation cards: propose_setting_change (fees/prices), propose_contractor_decision (approve/reject an applicant), propose_digest_import (City of Detroit bid digest rows), propose_trial_code (BIGPIVOT60 for a workshop attendee or contractor), propose_pulse (energy pulse), and propose_code_change (UI/feature change → GitHub pull request). Tell the user a card is waiting for their Confirm.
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
    description: "Look up records. entity: contractors | pending_contractors | jobs | bids | escrows | disputes | references | workshop | notifications | audit_log | bid_digest | change_requests | past_conversations | comments | visitor_feedback. Optional text filter.",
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
    name: "propose_contractor_decision",
    description: "Prepare a confirmation card to approve (publish) or reject a pending contractor. Find the id with query_records(pending_contractors). Approval only works if the No Jack Legs gate passes.",
    input_schema: { type: "object", properties: { contractor_id: { type: "string" }, decision: { type: "string", enum: ["approve", "reject"] }, reason: { type: "string" } }, required: ["contractor_id", "decision"] },
  },
  {
    name: "propose_digest_import",
    description: "Prepare a confirmation card to import City of Detroit Daily Bid Digest rows. CSV lines: NegotiationID,Title,Type,Trade,OpenDate,CloseDate,Department (dates YYYY-MM-DD).",
    input_schema: { type: "object", properties: { csv: { type: "string" } }, required: ["csv"] },
  },
  {
    name: "propose_trial_code",
    description: "Prepare a confirmation card to issue a BIGPIVOT60 60-day trial to a workshop registrant (registration_id) or a contractor (contractor_id).",
    input_schema: { type: "object", properties: { registration_id: { type: "string" }, contractor_id: { type: "string" } } },
  },
  {
    name: "propose_pulse",
    description: `Prepare a confirmation card to send an energy pulse now. kind: ${Object.keys(PULSES).join(" | ")}.`,
    input_schema: { type: "object", properties: { kind: { type: "string" } }, required: ["kind"] },
  },
  {
    name: "propose_code_change",
    description: "Turn a plain-English request for a UI/feature change into a structured spec. After confirmation it opens a GitHub pull request on stallingsderrick-maker/bigpivot that Claude implements (or a simulated PR preview without GITHUB_TOKEN).",
    input_schema: { type: "object", properties: { title: { type: "string" }, spec: { type: "string", description: "Markdown spec: goal, user story, acceptance criteria, pages/files likely affected, risks" } }, required: ["title", "spec"] },
  },
];

const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

const askerOf = (threadId: string) => (threadId.startsWith("regina") ? "Regina" : "Derrick");

export async function executeTool(name: string, input: Record<string, unknown>, threadId: string): Promise<unknown> {
  const createdBy = askerOf(threadId);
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
        data: { kind: "SETTING", title: `${SETTING_DEFS[key].label}: ${current} → ${value}`, spec: str(input.reason), payloadJson: JSON.stringify({ key, value }), createdBy },
      });
      await audit("copilot", "change.proposed", "ChangeRequest", cr.id, { key, from: current, to: value });
      return { proposed: true, changeRequestId: cr.id, note: "Waiting for Derrick's one-click approval in the Co-Pilot panel." };
    }
    case "propose_code_change": {
      const cr = await prisma.changeRequest.create({ data: { kind: "CODE", title: str(input.title, "Site change"), spec: str(input.spec), createdBy } });
      await audit("copilot", "change.proposed", "ChangeRequest", cr.id, { kind: "CODE" });
      return { proposed: true, changeRequestId: cr.id, note: "Waiting for Confirm. Then it opens a GitHub pull request that Claude implements (simulated PR preview if GitHub isn't connected)." };
    }
    case "propose_contractor_decision": {
      const c = await prisma.contractorProfile.findUnique({ where: { id: str(input.contractor_id) } });
      if (!c) return { error: "No contractor with that id — use query_records(pending_contractors)." };
      const approve = str(input.decision) === "approve";
      return proposeAction(createdBy, approve ? "approve_contractor" : "reject_contractor", { contractorId: c.id }, `${approve ? "Approve & publish" : "Send back"}: ${c.legalName}`, str(input.reason, `${c.primaryTrade} · ${c.zipCode}`));
    }
    case "propose_digest_import": {
      const csv = str(input.csv).trim();
      const rows = csv.split(/\r?\n/).filter((l) => l.trim() && !/^negotiation/i.test(l));
      if (!rows.length) return { error: "No rows." };
      return proposeAction(createdBy, "import_digest", { csv }, `Import ${rows.length} bid digest row(s)`, rows.slice(0, 6).join("\n"));
    }
    case "propose_trial_code": {
      if (input.registration_id) {
        const w = await prisma.workshopRegistration.findUnique({ where: { id: str(input.registration_id) } });
        if (!w) return { error: "Registration not found — use query_records(workshop)." };
        return proposeAction(createdBy, "issue_trial", { registrationId: w.id }, `Issue BIGPIVOT60 to ${w.name} (${w.companyName})`, `Workshop ${w.tier} attendee · ${w.email}`);
      }
      const c = await prisma.contractorProfile.findUnique({ where: { id: str(input.contractor_id) } });
      if (!c) return { error: "Give a registration_id or contractor_id." };
      return proposeAction(createdBy, "issue_trial", { contractorId: c.id }, `Issue BIGPIVOT60 to ${c.legalName}`, "60-day free membership");
    }
    case "propose_pulse": {
      const kind = str(input.kind);
      if (!isPulseKind(kind)) return { error: `kind must be one of ${Object.keys(PULSES).join(", ")}` };
      const p = await previewPulse(kind);
      return proposeAction(createdBy, "send_pulse", { kind }, `Send "${PULSES[kind].label}" to ${p.recipients} contractor(s)`, `Preview: ${p.sample}`);
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

async function proposeAction(createdBy: string, action: string, args: Record<string, string>, title: string, spec: string) {
  const cr = await prisma.changeRequest.create({ data: { kind: "ACTION", title, spec, payloadJson: JSON.stringify({ action, args }), createdBy } });
  await audit("copilot", "change.proposed", "ChangeRequest", cr.id, { action });
  return { proposed: true, changeRequestId: cr.id, note: "Confirmation card is waiting in the chat." };
}

async function queryRecords(entity: string, filter: string, limit: number, threadId: string) {
  const f = filter ? { contains: filter } : undefined;
  switch (entity) {
    case "contractors":
    case "pending_contractors":
      return prisma.contractorProfile.findMany({
        where: { verificationStatus: entity === "pending_contractors" ? "PENDING" : undefined, ...(f ? { OR: [{ legalName: f }, { primaryTrade: f }, { zipCode: f }] } : {}) },
        select: { id: true, legalName: true, primaryTrade: true, verificationStatus: true, laraVerified: true, w9OnFile: true, bankNameMatch: true, net45Capacity: true, entityType: true, zipCode: true, googleRating: true, avgResponseHours: true, completedJobs: true, disputesCount: true, glCoverageAmount: true, glExpiresAt: true, subscriptionStatus: true, trialEndsAt: true, badgesJson: true, einMasked: true, createdAt: true },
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
      return prisma.changeRequest.findMany({ where: threadId.startsWith("regina") ? { createdBy: "Regina" } : {}, orderBy: { createdAt: "desc" }, take: limit });
    case "comments":
      return prisma.feedback.findMany({ where: f ? { OR: [{ body: f }, { pagePath: f }] } : {}, orderBy: { createdAt: "desc" }, take: limit });
    case "visitor_feedback":
      return prisma.visitorFeedback.findMany({ where: f ? { OR: [{ comment: f }, { pagePath: f }, { lookingFor: f }] } : {}, orderBy: { createdAt: "desc" }, take: limit });
    case "past_conversations":
      return prisma.copilotMessage.findMany({
        where: { threadId: threadId.startsWith("regina") ? { not: threadId, startsWith: "regina" } : { not: threadId }, displayText: f ?? { not: "" } },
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

export type PageContext = { path?: string; filters?: Record<string, string>; heading?: string; title?: string; activeTab?: string; visible?: string };

async function liveCounts() {
  const [pending, verified, openJobs, openBids, disputes, inspecting, unread] = await Promise.all([
    prisma.contractorProfile.count({ where: { verificationStatus: "PENDING" } }),
    prisma.contractorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    prisma.jobPosting.count({ where: { status: "OPEN" } }),
    prisma.municipalBidDigest.count({ where: { closeDate: { gte: new Date() } } }),
    prisma.dispute.count({ where: { status: { not: "RESOLVED" } } }),
    prisma.escrowTransaction.count({ where: { status: "PROOF_SUBMITTED" } }),
    prisma.notification.count({ where: { readAt: null, audience: { in: ["SUPER_ADMIN", "OPS_DIRECTOR"] } } }),
  ]);
  return `pending applicants ${pending} · verified ${verified} · open scopes ${openJobs} · open City/DHC bids ${openBids} · open disputes ${disputes} · escrows in inspection ${inspecting} · unread admin alerts ${unread}`;
}

export async function chat(threadId: string, text: string, ctx: PageContext, asker: "Derrick" | "Regina"): Promise<{ reply: string; mode: "claude" | "demo" }> {
  const pagePath = ctx.path || "/";
  const filters = ctx.filters && Object.keys(ctx.filters).length ? ` · filters ${JSON.stringify(ctx.filters)}` : "";
  const userContent = `[${asker} is on ${pagePath}${filters}${ctx.heading ? ` · heading "${ctx.heading}"` : ""}${ctx.activeTab ? ` · tab "${ctx.activeTab}"` : ""} · ${new Date().toLocaleString("en-US", { timeZone: "America/Detroit" })} Detroit time]\n[Live counts: ${await liveCounts()}]${ctx.visible ? `\n[On screen: ${ctx.visible.slice(0, 1200)}]` : ""}\n${text}`;
  await save(threadId, "user", userContent, text, pagePath);
  await audit(asker, "copilot.asked", "CopilotThread", threadId, { text: text.slice(0, 200), page: pagePath });

  if (!aiAvailable()) {
    const reply = await demoBrain(text, threadId, ctx);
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
        results.push({ type: "tool_result", tool_use_id: block.id, content: `Error: ${redactSecrets(e instanceof Error ? e.message : "failed")}`, is_error: true });
      }
    }
    messages.push({ role: "user", content: results });
    await save(threadId, "user", results, "", pagePath);
  }
  return { reply: finalText || "Done.", mode: "claude" };
}

// ------------------------------------------------------------------ demo brain (no API key)
// Pattern-matched answers backed by the same tools, so the Co-Pilot is useful in demos.
async function demoBrain(text: string, threadId: string, ctx: PageContext): Promise<string> {
  const t = text.toLowerCase();
  const card = "\n\nA confirmation card is below — click **Confirm** to do it, or Cancel.";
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
    return `**Proposal ready:** ${SETTING_DEFS[key].label} → **${value}%**.\n\n90-day impact: gross ${usd(base.gross)} → **${usd(f.gross)}** (${f.gross >= base.gross ? "+" : ""}${usd(f.gross - base.gross)}).\n\nClick **Confirm** below to apply it across the site instantly, or Cancel.${footer}`;
  }

  // Database actions → confirmation cards
  if (/^(approve|publish|verify|reject|send back)\b/.test(t) || /\b(approve|reject)\b.*\b(contractor|llc|inc|applicant|heating|electric|plumbing|roof)/.test(t)) {
    const pending = await prisma.contractorProfile.findMany({ where: { verificationStatus: "PENDING" } });
    const target = pending.find((p) => t.includes(p.legalName.toLowerCase().split(" ").slice(0, 2).join(" "))) ?? pending.find((p) => t.includes(p.legalName.toLowerCase().split(" ")[0]));
    if (!target) return `Which applicant? Pending now: ${pending.map((p) => `**${p.legalName}**`).join(", ") || "none"}.${footer}`;
    const r = (await executeTool("propose_contractor_decision", { contractor_id: target.id, decision: /reject|send back/.test(t) ? "reject" : "approve" }, threadId)) as { error?: string };
    return (r.error ?? `Ready to ${/reject|send back/.test(t) ? "send back" : "approve and publish"} **${target.legalName}**.${card}`) + footer;
  }
  if (/(trial|bigpivot60)/.test(t) && /(issue|give|send|grant)/.test(t)) {
    const regs = await prisma.workshopRegistration.findMany({ where: { trialCodeIssued: null } });
    const contractors = await prisma.contractorProfile.findMany({ where: { subscriptionStatus: { not: "TRIAL" } }, select: { id: true, legalName: true, ownerFirstName: true } });
    const named = (s: string) => s && t.includes(s.toLowerCase());
    const c = contractors.find((x) => named(x.legalName.split(" ")[0]) || named(x.ownerFirstName));
    const w = regs.find((r) => named(r.name.split(" ")[0])) ?? (c ? undefined : regs[0]);
    if (!w && c) {
      await executeTool("propose_trial_code", { contractor_id: c.id }, threadId);
      return `Ready to issue **BIGPIVOT60** (60 days free) to **${c.legalName}**.${card}${footer}`;
    }
    if (!w) return "Every workshop registrant already has a BIGPIVOT60 code. Name a contractor and I'll issue it to them." + footer;
    await executeTool("propose_trial_code", { registration_id: w.id }, threadId);
    return `Ready to issue **BIGPIVOT60** (60 days free) to **${w.name}** of ${w.companyName}.${card}${footer}`;
  }
  if (/pulse|bid drop|leaderboard|wake.?up|nudge|countdown/.test(t) && /(send|launch|fire|run|dispatch)/.test(t)) {
    const kind = /leaderboard/.test(t) ? "MONTHLY_LEADERBOARD" : /season|wake/.test(t) ? "SEASONAL_WAKEUP" : /nudge|low/.test(t) ? "LOW_COMPETITION_NUDGE" : /closing|countdown|24/.test(t) ? "RFQ_CLOSING_24H" : "MONDAY_BID_DROP";
    await executeTool("propose_pulse", { kind }, threadId);
    return `Ready to send the **${PULSES[kind as keyof typeof PULSES].label}** pulse.${card}${footer}`;
  }
  if (/import/.test(t) && /\d{2}[A-Z]{2}\d{4}|digest|negotiation/i.test(text)) {
    const lines = text.split(/\n/).filter((l) => l.split(",").length >= 6);
    if (!lines.length) return "Paste the digest rows (one per line): `NegotiationID,Title,Type,Trade,OpenDate,CloseDate,Department` and I'll prepare the import." + footer;
    await executeTool("propose_digest_import", { csv: lines.join("\n") }, threadId);
    return `Ready to import **${lines.length}** bid digest row(s).${card}${footer}`;
  }
  if (/where am i|what am i (looking|seeing)|what.?s on (this|the) page|what (page|screen) is this/.test(t)) {
    const peek = ctx.visible ? ` On screen I can see: "${ctx.visible.slice(0, 220)}…"` : "";
    return `You're on **${ctx.path}**${ctx.heading ? ` ("${ctx.heading}")` : ""}${ctx.filters && Object.keys(ctx.filters).length ? ` with filters ${Object.entries(ctx.filters).map(([k, v]) => `${k}=${v}`).join(", ")}` : ""}.${peek} Live: ${await liveCounts()}.${footer}`;
  }
  if (/comment|feedback|notes?\b/.test(t) && /(open|show|list|what|read|review|any)/.test(t)) {
    const open = await prisma.feedback.findMany({ where: { status: { in: ["OPEN", "PLANNED"] } }, orderBy: { createdAt: "desc" }, take: 10 });
    if (!open.length) return "No open page comments right now. Use the **💬 Comments** button on any page to leave one." + footer;
    return `**${open.length} open comment(s):**\n${open.map((c) => `- **${c.pagePath}** — ${c.body.slice(0, 140)} _(${c.author}, ${c.status.toLowerCase()})_`).join("\n")}\n\nSay "make a change request from the first comment" or use the button on each comment.${footer}`;
  }
  if (/change request from (the )?(first|latest|last|newest) comment/.test(t)) {
    const c = await prisma.feedback.findFirst({ where: { status: "OPEN" }, orderBy: { createdAt: "desc" } });
    if (!c) return "There are no open comments to turn into a change request." + footer;
    await executeTool("propose_code_change", { title: c.body.slice(0, 80), spec: `## Request (from a page comment by ${c.author})\n${c.body}\n\n## Page\n${c.pagePath}${c.pageTitle ? ` — ${c.pageTitle}` : ""}\n\n## Acceptance criteria\n- Matches the white / municipal blue / gold design system\n- Works on mobile and desktop\n- \`npm run build\` passes` }, threadId);
    await prisma.feedback.update({ where: { id: c.id }, data: { status: "PLANNED" } });
    return `Turned the latest comment into a change request: **"${c.body.slice(0, 80)}"**.${card}${footer}`;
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

  if (/request (a )?(ui|feature|site)? ?change|^request:|^(please )?(can you |could you |i want (you )?to |let'?s )?(add|build|create|change|redesign|make|put|move|remove|rename|fix|update|replace|hide|show)\b|(add|build|create|change|redesign|make|put|move|remove)\b.*\b(page|button|section|feature|banner|form|color|colour|layout|site|dashboard|header|footer|menu|text|title|logo|card|tab)/.test(t)) {
    const spec = `## Request\n${text}\n\n## Where\nPage: ${ctx.path ?? "/"}${ctx.heading ? ` ("${ctx.heading}")` : ""}${ctx.activeTab ? ` · tab "${ctx.activeTab}"` : ""}\n\n## Acceptance criteria\n- Matches the white / municipal blue / gold design system\n- Works on mobile and desktop\n- \`npm run build\` passes\n\n## Notes\nDrafted by the Co-Pilot demo brain.`;
    await executeTool("propose_code_change", { title: text.slice(0, 80), spec }, threadId);
    return `I turned that into a spec: **"${text.slice(0, 80)}"**. Confirm below and it opens a GitHub pull request that Claude builds for you to review.${footer}`;
  }

  return `I can see you're on **${ctx.path}**. I can help with:\n- **Actions** — "Approve Hamtramck Heating & Air", "Issue a trial to Brenda", "Send the Monday bid drop pulse"\n- **Revenue** — "How much have we made?"\n- **Forecasts** — "Project our next 90 days if we close 40 contractors and 3 DHC jobs"\n- **Fee changes** — "Change standard escrow fee to 8%"\n- **Radar** — "What should I check into?"\n- **Competitors** — "What are Thumbtack and Angi doing?"\n- **Health** — "Is everything working?"\n- **Site changes** — "Add a testimonials section to the home page"${footer}`;
}
