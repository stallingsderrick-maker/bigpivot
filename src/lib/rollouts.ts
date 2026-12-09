import { prisma } from "./prisma";
import type { DemoRole } from "./constants";

// Derrick's back-pocket modules. Derrick always has them (in his private Architect drawer).
// Each can be silently published onto Regina's /admin view with a Feature Rollout Switch.
export const MODULES = {
  copilot: { label: "Big Pivot Co-Pilot", blurb: "AI advisor that reads the page and database, answers questions and prepares 1-click actions." },
  revenue: { label: "Revenue & 51/49 Forecaster", blurb: "Earned revenue across all streams plus 30/90/365-day projections and the net split." },
  radar: { label: "Money & Risk Radar", blurb: "Expiring insurance, RFP coverage gaps, stalled onboarding and workflow bottlenecks." },
  competitor: { label: "Competitor & Procurement Radar", blurb: "Thumbtack / Angi / Housing Agency Marketplace moves plus City, DHC, HUD and Davis-Bacon updates." },
  grants: { label: "Grant Impact Scorecard", blurb: "Detroit vendor, MBE/WBE/Section 3 and local payout metrics for grant applications." },
  pulses: { label: "Energy Pulse Launcher", blurb: "Send Monday bid drops, seasonal wake-ups, nudges, countdowns and leaderboards." },
  disputes: { label: "Dispute Desk", blurb: "Frozen payouts with evidence from both sides and release / split / refund decisions." },
  references: { label: "Reference Desk", blurb: "Reference verification status, resends and phone-verified overrides." },
  escrow: { label: "Escrow Monitor", blurb: "Every escrow transaction with manual complete / release overrides." },
  audit: { label: "Audit & Message Log", blurb: "Everything that happened plus the email / SMS dispatch log." },
  pricing: { label: "Pricing & Fee Settings", blurb: "Live escrow fees, thresholds, inspection days and subscription prices." },
  feedback: { label: "Visitor Feedback Results", blurb: "What visitors say in the \"Was this page helpful?\" box: per-page scores and recent comments." },
  watchdog: { label: "Fail-Safe Watchdog", blurb: "Database, automation engine, bid feed and integrations health." },
} as const;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];
export const isModuleKey = (k: string): k is ModuleKey => k in MODULES;

export async function getRollouts(): Promise<Record<ModuleKey, boolean>> {
  const rows = await prisma.featureRollout.findMany();
  const out = Object.fromEntries(MODULE_KEYS.map((k) => [k, false])) as Record<ModuleKey, boolean>;
  for (const r of rows) if (isModuleKey(r.key)) out[r.key] = r.enabled;
  return out;
}

export async function canUseModule(role: DemoRole, key: ModuleKey) {
  if (role === "SUPER_ADMIN") return true;
  if (role !== "OPS_DIRECTOR") return false;
  return (await getRollouts())[key];
}

// Who should receive work for a module: Regina once it's rolled out to her, otherwise Derrick.
export async function moduleOwnerAudience(key: ModuleKey): Promise<"OPS_DIRECTOR" | "SUPER_ADMIN"> {
  return (await getRollouts())[key] ? "OPS_DIRECTOR" : "SUPER_ADMIN";
}
