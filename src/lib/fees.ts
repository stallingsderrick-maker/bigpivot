// Pure fee/pricing math. Live values come from PlatformSetting via src/lib/settings.ts.
export type FeeSettings = {
  standardFeePct: number; // jobs under threshold
  largeFeePct: number; // jobs at/over threshold (commercial / gov)
  eliteFeePct: number; // Municipal Elite tier on standard jobs
  threshold: number;
  inspectionDays: number;
};

export const DEFAULT_FEES: FeeSettings = { standardFeePct: 10, largeFeePct: 5, eliteFeePct: 8, threshold: 5000, inspectionDays: 7 };

// Backwards-compatible constants (defaults)
export const LARGE_CONTRACT_THRESHOLD = DEFAULT_FEES.threshold;
export const INSPECTION_HOLD_DAYS = DEFAULT_FEES.inspectionDays;

export const PRICING = {
  subscriptionMonthly: 49,
  subscriptionElite: 99,
  promoCode: "BIGPIVOT60",
  promoTrialDays: 60,
  capabilityStatement: 199,
  conciergeOrganized: 1000,
  conciergeDisorganized: 1500,
  factoringReferralPct: 1.5,
  workshop: { POWER: 297, ELITE: 697, VIP: 1497 } as Record<string, number>,
};

export function platformFeePercent(total: number, s: FeeSettings = DEFAULT_FEES, tier?: string): number {
  if (total >= s.threshold) return s.largeFeePct;
  return tier === "MUNICIPAL_ELITE" ? Math.min(s.eliteFeePct, s.standardFeePct) : s.standardFeePct;
}

export function feeBreakdown(total: number, depositPct = 30, s: FeeSettings = DEFAULT_FEES, tier?: string) {
  const pct = platformFeePercent(total, s, tier);
  const fee = Math.round((total * pct) / 100);
  return {
    total,
    pct,
    fee,
    net: total - fee,
    deposit: Math.round((total * depositPct) / 100),
    tier:
      total >= s.threshold
        ? `Large Commercial / Government (≥ $${s.threshold.toLocaleString()})`
        : tier === "MUNICIPAL_ELITE"
          ? "Municipal Elite reduced fee"
          : `Standard (< $${s.threshold.toLocaleString()})`,
  };
}

export const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
