export const LARGE_CONTRACT_THRESHOLD = 5000;
export const INSPECTION_HOLD_DAYS = 7;

export const PRICING = {
  subscriptionMonthly: 49,
  promoCode: "BIGPIVOT60",
  promoTrialDays: 60,
  capabilityStatement: 199,
  conciergeOrganized: 1000,
  conciergeDisorganized: 1500,
  workshop: { POWER: 297, ELITE: 697, VIP: 1497 } as Record<string, number>,
};

export function platformFeePercent(total: number): number {
  return total >= LARGE_CONTRACT_THRESHOLD ? 5 : 10;
}

export function feeBreakdown(total: number, depositPct = 30) {
  const pct = platformFeePercent(total);
  const fee = Math.round((total * pct) / 100);
  return {
    total,
    pct,
    fee,
    net: total - fee,
    deposit: Math.round((total * depositPct) / 100),
    tier: pct === 5 ? "Large Commercial / Government (≥ $5,000)" : "Standard (< $5,000)",
  };
}

export const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
