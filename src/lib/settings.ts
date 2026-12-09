import { prisma } from "./prisma";
import { DEFAULT_FEES, type FeeSettings } from "./fees";

// Settings the Super Admin (or the Co-Pilot, with approval) may change.
export const SETTING_DEFS: Record<string, { label: string; min: number; max: number; default: number }> = {
  standardFeePct: { label: "Standard escrow fee % (jobs under threshold)", min: 0, max: 25, default: DEFAULT_FEES.standardFeePct },
  largeFeePct: { label: "Large commercial/gov escrow fee %", min: 0, max: 25, default: DEFAULT_FEES.largeFeePct },
  eliteFeePct: { label: "Municipal Elite fee % (standard jobs)", min: 0, max: 25, default: DEFAULT_FEES.eliteFeePct },
  threshold: { label: "Large-contract threshold ($)", min: 500, max: 1_000_000, default: DEFAULT_FEES.threshold },
  inspectionDays: { label: "Post-completion inspection hold (days)", min: 1, max: 30, default: DEFAULT_FEES.inspectionDays },
  subscriptionMonthly: { label: "Contractor Pro subscription ($/mo)", min: 0, max: 999, default: 49 },
  subscriptionElite: { label: "Contractor Elite subscription ($/mo)", min: 0, max: 999, default: 99 },
};

export async function getSettings(): Promise<Record<string, number>> {
  const rows = await prisma.platformSetting.findMany();
  const out: Record<string, number> = {};
  for (const [k, d] of Object.entries(SETTING_DEFS)) out[k] = d.default;
  for (const r of rows) if (r.key in SETTING_DEFS) out[r.key] = Number(r.value);
  return out;
}

export async function getFeeSettings(): Promise<FeeSettings> {
  const s = await getSettings();
  return { standardFeePct: s.standardFeePct, largeFeePct: s.largeFeePct, eliteFeePct: s.eliteFeePct, threshold: s.threshold, inspectionDays: s.inspectionDays };
}

export function validateSetting(key: string, value: number): string | null {
  const d = SETTING_DEFS[key];
  if (!d) return `Unknown setting "${key}". Allowed: ${Object.keys(SETTING_DEFS).join(", ")}`;
  if (!Number.isFinite(value) || value < d.min || value > d.max) return `${d.label} must be between ${d.min} and ${d.max}.`;
  return null;
}

export async function setSetting(key: string, value: number) {
  await prisma.platformSetting.upsert({ where: { key }, update: { value: String(value) }, create: { key, value: String(value) } });
}
